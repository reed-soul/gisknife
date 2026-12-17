# Skill Evaluations

Every skill under `skills/<name>/` ships `evals/evals.json` (5 high-signal prompts per skill, 30 total across the GISKnife suite). Each case targets a real silent GIS failure mode or `gisknife` contract guardrail, with explicit `expected_behavior` and `must_not` assertions.

## Validate Eval Schemas Locally

```bash
node -e '
const fs = require("fs");
for (const dir of fs.readdirSync("skills")) {
  const p = `skills/${dir}/evals/evals.json`;
  const data = JSON.parse(fs.readFileSync(p, "utf8"));
  if (!data.skill_name || !Array.isArray(data.evals) || data.evals.length < 5) {
    throw new Error(`Invalid eval file: ${p}`);
  }
  for (const e of data.evals) {
    if (!e.id || !e.prompt || !e.expected_behavior?.length || !e.must_not?.length) {
      throw new Error(`Incomplete eval case ${e.id} in ${p}`);
    }
  }
  console.log(`OK ${p} (${data.evals.length} evals)`);
}
'
```

## Manual A/B Eval Protocol (Before Release)

1. Start a fresh coding-agent session **without** the skill installed. Run each prompt and note which items in `expected_behavior` were missed or which `must_not` traps occurred.
2. Install the skill (`npx skills add reed-soul/gisknife --skill <name>`), open a fresh session, and run the exact same prompts.
3. A prompt passes only when **every** `expected_behavior` item is satisfied and **zero** `must_not` items occur.
4. Any failure with the skill installed points to a guardrail gap to tighten in `skills/<name>/SKILL.md` or its `references/*.md`.
