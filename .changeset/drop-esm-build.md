---
"reassure": minor
"@callstack/reassure-cli": minor
"@callstack/reassure-compare": minor
"@callstack/reassure-danger": minor
"@callstack/reassure-logger": minor
"@callstack/reassure-measure": minor
---

chore: publish CommonJS builds only. The separate ESM build (`lib/module`) and the `module` field are removed. Jest already loads the CommonJS build, so test code is unaffected, and `import { ... } from 'reassure'` in ESM code keeps working through Node.js CommonJS interop. Type declarations moved from `lib/typescript/commonjs` to `lib/typescript`.
