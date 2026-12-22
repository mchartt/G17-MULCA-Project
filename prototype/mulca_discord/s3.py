"""
Signed requests to an S3-compatible store (Supabase Storage), with the standard
library: the snapshot of /data (deploy/render/snapshot.py) and the files of the
Library (files.py) use the same bucket and the same access key.
"""

from __future__ import annotations

import datetime
import hashlib
import hmac
from typing import NamedTuple
from urllib.parse import quote, urlsplit


class S3Key(NamedTuple):
    """An S3 access key: every request is signed with it (AWS Signature Version 4)."""

    key_id: str
    secret: str
    region: str


def s3_headers(key: S3Key, method: str, url: str, body: bytes, *, now: datetime.datetime | None = None) -> dict[str, str]:
    """
    The headers that sign one S3 request (AWS Signature Version 4, service
    "s3"). Written here with the standard library so the image needs no SDK.
    Only the host, the date and the body's hash are signed: any other header
    the caller adds travels unsigned, which S3 allows.
    """
    now = now or datetime.datetime.now(datetime.timezone.utc)
    stamp = now.strftime("%Y%m%dT%H%M%SZ")
    day = stamp[:8]
    parts = urlsplit(url)
    body_hash = hashlib.sha256(body).hexdigest()
    signed = "host;x-amz-content-sha256;x-amz-date"
    canonical = "\n".join([
        method,
        quote(parts.path or "/", safe="/-_.~"),
        "",  # no query string
        f"host:{parts.netloc}",
        f"x-amz-content-sha256:{body_hash}",
        f"x-amz-date:{stamp}",
        "",
        signed,
        body_hash,
    ])
    scope = f"{day}/{key.region}/s3/aws4_request"
    to_sign = "\n".join(["AWS4-HMAC-SHA256", stamp, scope, hashlib.sha256(canonical.encode()).hexdigest()])

    def mac(secret: bytes, text: str) -> bytes:
        return hmac.new(secret, text.encode(), hashlib.sha256).digest()

    signing_key = mac(mac(mac(mac(("AWS4" + key.secret).encode(), day), key.region), "s3"), "aws4_request")
    signature = hmac.new(signing_key, to_sign.encode(), hashlib.sha256).hexdigest()
    return {
        "x-amz-date": stamp,
        "x-amz-content-sha256": body_hash,
        "Authorization": f"AWS4-HMAC-SHA256 Credential={key.key_id}/{scope}, SignedHeaders={signed}, Signature={signature}",
    }
