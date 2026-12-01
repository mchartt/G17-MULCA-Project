"""
"Connect Discord" / "Connect Slack" on the web profile (linked_accounts.py).

    GET  /api/me/accounts                     + Bearer account token
         -> {accounts: [{platform, name, avatarUrl}], available: {discord, slack}}
    POST /api/me/accounts/{platform}/start    + Bearer -> {url}  (the platform's sign-in page)
    GET  /api/me/accounts/{platform}/callback <- the platform sends the person back here;
         the account is saved, every space of the person learns it, and the
         browser goes back to the app with ?connected=<platform> (or ?connect_error=...).
    POST /api/me/accounts/{platform}/remove   + Bearer -> {removed}

The start is a POST with the account token (the browser then opens the
returned address), because the callback is opened by the platform's redirect
and carries no token: the signed state names the person instead.

Environment (a missing pair only hides that platform's button):
    DISCORD_CLIENT_SECRET (+ DISCORD_CLIENT_ID, or read from DISCORD_BOT_TOKEN)
    SLACK_CLIENT_ID, SLACK_CLIENT_SECRET   (the same Slack app as "Add to Slack")
    CADENCE_PUBLIC_URL   this server's address; the redirect URLs registered with
                         Discord and Slack are <it>/api/me/accounts/<platform>/callback
    CADENCE_APP_URL      where the browser goes back to (default: this server),
                         unless the sign-in started from another known address of
                         the app (this server, CADENCE_APP_URL or MULCA_WEB_ALLOWED_ORIGINS):
                         then it goes back there, where the person is logged in (1/12)
"""

from __future__ import annotations

import asyncio
import logging
import os
from typing import Awaitable, Callable, Mapping
from urllib.parse import urlencode

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import RedirectResponse

from .account_routes import bearer
from .connect_routes import discord_client_id
from .linked_accounts import (
    PLATFORMS,
    LinkedAccount,
    authorize_url,
    discord_exchange,
    make_state,
    read_state,
    slack_exchange,
)

logger = logging.getLogger(__name__)

# platform, code, redirect_uri -> the signed-in account (tests pass their own)
Exchange = Callable[[str, str, str], Awaitable[LinkedAccount]]


def platform_keys(env: Mapping[str, str], platform: str) -> tuple[str, str] | None:
    """(client id, client secret) for that platform's sign-in, or None if not set up here."""
    if platform == "discord":
        client_id, secret = discord_client_id(env), env.get("DISCORD_CLIENT_SECRET", "").strip()
    elif platform == "slack":
        client_id, secret = env.get("SLACK_CLIENT_ID", "").strip(), env.get("SLACK_CLIENT_SECRET", "").strip()
    else:
        return None
    return (client_id, secret) if client_id and secret else None


def add_identity_routes(app: FastAPI, hub, env: Mapping[str, str] = os.environ, exchange: Exchange | None = None) -> None:
    accounts, linked = hub.accounts, hub.linked

    def signed_in(authorization: str):
        user = accounts.user_by_token(bearer(authorization))
        if user is None:
            raise HTTPException(401, "Log in again.")
        return user

    def public_url(request: Request) -> str:
        return (env.get("CADENCE_PUBLIC_URL") or str(request.base_url)).rstrip("/")

    def callback_url(request: Request, platform: str) -> str:
        return f"{public_url(request)}/api/me/accounts/{platform}/callback"

    def app_url(request: Request) -> str:
        return (env.get("CADENCE_APP_URL") or public_url(request) + "/").rstrip("/") + "/"

    def known_origins(request: Request) -> set[str]:
        """The addresses the app is served from: the browser may go back to any of them."""
        found = {public_url(request), app_url(request).rstrip("/")}
        found.update(o.strip().rstrip("/") for o in env.get("MULCA_WEB_ALLOWED_ORIGINS", "").split(","))
        return {o for o in found if o}

    # state -> the address the sign-in started from. The login lives in that
    # address's browser storage, so going back anywhere else shows a logged-out
    # page. Kept in memory: after a restart the person lands on CADENCE_APP_URL.
    started_from: dict[str, str] = {}

    def back(request: Request, state: str = "", **query: str) -> RedirectResponse:
        origin = started_from.pop(state, None) if state else None
        target = origin + "/" if origin else app_url(request)
        return RedirectResponse(target + "?" + urlencode(query), status_code=302)

    def known(platform: str) -> tuple[str, str]:
        keys = platform_keys(env, platform)
        if platform not in PLATFORMS or keys is None:
            raise HTTPException(404, "This server cannot connect that account yet.")
        return keys

    @app.get("/api/me/accounts")
    async def list_accounts(authorization: str = Header(default="")) -> dict:
        user = signed_in(authorization)
        return {
            "accounts": [a.to_json() for a in linked.of(user.id)],
            "available": {p: platform_keys(env, p) is not None for p in PLATFORMS},
        }

    @app.post("/api/me/accounts/{platform}/start")
    async def start(platform: str, request: Request, authorization: str = Header(default="")) -> dict:
        user = signed_in(authorization)
        client_id, secret = known(platform)
        state = make_state(secret, user.id, platform)
        origin = request.headers.get("origin", "").rstrip("/")
        if origin in known_origins(request):
            if len(started_from) > 500:  # sign-ins never finished: forget the oldest
                started_from.pop(next(iter(started_from)))
            started_from[state] = origin
        return {"url": authorize_url(platform, client_id, callback_url(request, platform), state)}

    @app.get("/api/me/accounts/{platform}/callback")
    async def callback(platform: str, request: Request, code: str = "", state: str = "", error: str = ""):
        keys = platform_keys(env, platform)
        if platform not in PLATFORMS or keys is None:
            return back(request, state, connect_error="not_set_up")
        if error:
            return back(request, state, connect_error="cancelled")
        user_id = read_state(keys[1], state, platform)
        user = accounts.user(user_id) if user_id is not None else None
        if not code or user is None:
            return back(request, state, connect_error="expired")
        try:
            if exchange is not None:
                account = await exchange(platform, code, callback_url(request, platform))
            elif platform == "discord":
                account = await discord_exchange(keys[0], keys[1], code, callback_url(request, platform))
            else:
                account = await slack_exchange(keys[0], keys[1], code, callback_url(request, platform))
            previous = linked.link(user.id, account)
        except Exception:
            logger.exception("Connect %s: the sign-in did not complete", platform)
            return back(request, state, connect_error="failed")
        logger.info("Connect %s: web user %s linked an account", platform, user.id)
        # Every space of the person (and of whoever had this account before) learns it.
        asyncio.create_task(hub.share_accounts(user))
        if previous is not None:
            previous_user = accounts.user(previous)
            if previous_user is not None:
                asyncio.create_task(hub.share_accounts(previous_user, removed=account))
        return back(request, state, connected=platform)

    @app.post("/api/me/accounts/{platform}/remove")
    async def remove(platform: str, authorization: str = Header(default="")) -> dict:
        user = signed_in(authorization)
        if platform not in PLATFORMS:
            raise HTTPException(404, "Unknown platform.")
        gone = linked.remove(user.id, platform)
        if gone is not None:
            asyncio.create_task(hub.share_accounts(user, removed=gone))
        return {"removed": gone is not None}
