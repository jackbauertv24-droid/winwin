"""Writes the report commentary with a small local model (llama.cpp on CPU).

usage: python scripts/commentary.py MODEL.gguf facts.json prompt.md out.md [seed]
Prints one JSON line with timings. Any failure exits non-zero.
"""
import json
import sys
import time

from llama_cpp import Llama

model_path, facts_path, prompt_path, out_path = sys.argv[1:5]
seed = int(sys.argv[5]) if len(sys.argv) > 5 else 1
prompt = open(prompt_path, encoding="utf-8").read() + json.dumps(json.load(open(facts_path)), indent=1)

t0 = time.time()
llm = Llama(model_path=model_path, n_ctx=4096, n_threads=4, n_threads_batch=4, seed=seed, verbose=False)
t1 = time.time()
r = llm.create_chat_completion(
    messages=[{"role": "user", "content": prompt}], temperature=0.3, max_tokens=700, seed=seed)
t2 = time.time()

choice = r["choices"][0]
if choice["finish_reason"] != "stop":
    sys.exit(f"model stopped early: {choice['finish_reason']}")
text = (choice["message"]["content"] or "").strip()
if not text:
    sys.exit("model returned no text")
open(out_path, "w", encoding="utf-8").write(text + "\n")
print(json.dumps({"seed": seed, "load_s": round(t1 - t0, 1), "write_s": round(t2 - t1, 1),
                  "tokens": r["usage"]["completion_tokens"]}))
