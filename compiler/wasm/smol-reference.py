# SPDX-License-Identifier: GPL-3.0-only
"""Independent Hugging Face reference for a local, pinned SmolLM2 checkpoint."""
import argparse
import json
from pathlib import Path
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

p = argparse.ArgumentParser()
p.add_argument("model_dir", type=Path)
p.add_argument("output", type=Path)
p.add_argument("--revision", required=True)
p.add_argument("--prompt", default="Once upon a time")
p.add_argument("--new-tokens", type=int, default=4)
a = p.parse_args()
assert 1 <= a.new_tokens <= 16
torch.set_num_threads(2)
tokenizer = AutoTokenizer.from_pretrained(a.model_dir, local_files_only=True, trust_remote_code=False)
model = AutoModelForCausalLM.from_pretrained(
    a.model_dir, local_files_only=True, trust_remote_code=False,
    torch_dtype=torch.float32, attn_implementation="eager",
).eval()
cases = []
for text in [a.prompt, "Hello world! 123", "Grüße 世界 🌍", "  a  b \n", "<|endoftext|>hello"]:
    ids = tokenizer.encode(text, add_special_tokens=False)
    cases.append(dict(text=text, ids=ids, decoded=tokenizer.decode(ids, skip_special_tokens=False, clean_up_tokenization_spaces=False)))
ids = tokenizer.encode(a.prompt, add_special_tokens=False)
assert 0 < len(ids) <= 48
with torch.inference_mode():
    x = torch.tensor([ids])
    logits = model(x, use_cache=False).logits[0, -1].tolist()
    generated = []
    for _ in range(a.new_tokens):
        token = int(model(x, use_cache=False).logits[0, -1].argmax())
        generated.append(token)
        if token == model.config.eos_token_id:
            break
        x = torch.cat((x, torch.tensor([[token]])), dim=1)
a.output.write_text(json.dumps(dict(revision=a.revision, prompt=a.prompt, promptIds=ids,
    tokenizerCases=cases, newTokens=a.new_tokens, logits=logits, generated=generated,
    continuation=tokenizer.decode(generated, skip_special_tokens=True, clean_up_tokenization_spaces=False)), ensure_ascii=False))
print("Reference prompt IDs:", ids, "generated:", generated)
