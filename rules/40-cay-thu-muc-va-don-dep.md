---
trigger: always_on
description: Repository layout and cleanup.
---

# Files
- Use gitignored .tmp/ or the repo equivalent for scratch files. Clean up afterward. Never commit production data, machine or IDE settings, logs or .env* except .env.example.
- Keep only required files and standard folders at root. Reuse existing folders and avoid empty ones. Use docs/specs/ and docs/plans/ under docs/ instead of docs/superpowers/.
