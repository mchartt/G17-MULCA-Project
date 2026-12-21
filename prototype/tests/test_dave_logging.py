"""The DAVE handshake lines of discord.py are shown, the rest of its DEBUG lines are not (__main__.py)."""

from __future__ import annotations

import logging

from mulca_discord.__main__ import show_dave_handshake


def test_only_the_dave_handshake_comes_through_at_debug(caplog):
    gateway = logging.getLogger("discord.gateway")
    voice_state = logging.getLogger("discord.voice_state")
    old = (gateway.level, voice_state.level, list(gateway.filters), list(voice_state.filters))
    try:
        show_dave_handshake()
        with caplog.at_level(logging.DEBUG):
            gateway.debug("For Shard ID %s: WebSocket Event: %s", 1, {"t": "MESSAGE_CREATE"})
            gateway.debug("MLS welcome processed for transition id %d", 3)
            voice_state.debug("Executing transition id %d", 2)
            gateway.info("Shard ID %s has connected to Gateway", 1)
        said = [record.getMessage() for record in caplog.records]
        assert said == [
            "MLS welcome processed for transition id 3",
            "Executing transition id 2",
            "Shard ID 1 has connected to Gateway",
        ]
    finally:
        gateway.setLevel(old[0])
        voice_state.setLevel(old[1])
        gateway.filters[:] = old[2]
        voice_state.filters[:] = old[3]
