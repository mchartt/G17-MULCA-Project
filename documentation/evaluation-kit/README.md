# Evaluation kit

- `live_cs5_cs3_cs2_corpus.py`: labelled corpus (30 cases) for CS5, CS3 and CS2, writer level, same method as `scripts/live_cs7_corpus.py` in MUCA-Server.
  1. Copy it into MUCA-Server's `scripts/` folder.
  2. `python scripts/live_cs5_cs3_cs2_corpus.py selftest` (no model, no cost).
  3. `python scripts/live_cs5_cs3_cs2_corpus.py writer all all "" 3 --env .env` (real model, spends Azure credit; critical cases run 3 times).
  4. Copy the summary lines into `docs/coordinator/CONVERSATION_EVAL.md` and into section 6.3 of the documentation.
- Observation sheet and end-of-session questionnaire (SUS + six statements on coordination and control): Annex D of the documentation.
