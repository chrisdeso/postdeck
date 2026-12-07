// llms.txt is the whole spec for AI assistants. Keep it small enough for small models:
// target 1,500 tokens, fail above 2,000. Count with o200k_base and add 15% for other tokenizers.
import { readFileSync } from "node:fs";
import { encode } from "gpt-tokenizer";

const n = Math.ceil(encode(readFileSync("llms.txt", "utf8")).length * 1.15);
console.log(`llms.txt: about ${n} tokens (target 1500, limit 2000)`);
if (n > 2000) process.exit(1);
