"""End-to-end chat smoke test with real weights; no network during generation."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    context = browser.new_context(offline=True, viewport={'width':1000,'height':900})
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto((ROOT/'web/fjson-studio.html').as_uri())
    page.locator('#new-menu-button').click()
    page.locator('#new-llm').click()
    llm = page.locator('.editor-pane.active[data-type="LLM"]')
    def item(name):
        return llm.locator('[data-llm="'+name+'"]')
    item('model').select_option('instruct')
    item('files').set_input_files([str(ROOT/'checkpoint'/f) for f in ['config.json','tokenizer.json','model.safetensors']])
    item('load').click()
    expect(item('generate')).to_be_enabled(timeout=180000)
    assert 'Ready' in item('status').inner_text(), item('status').inner_text()
    expect(item('config')).not_to_have_attribute('open','')
    item('parameters').locator('summary').click()
    item('count').fill('4')
    item('parameters').locator('summary').click()
    item('inspect-enabled').uncheck()
    for i, prompt in enumerate(['My name is Alice. Say hello.', 'What is my name?'], 1):
        item('prompt').fill(prompt)
        item('generate').click()
        expect(item('history').locator('.llm-user')).to_have_count(i,timeout=180000)
        expect(item('history').locator('.llm-assistant')).to_have_count(i)
        expect(item('generate')).to_be_enabled(timeout=180000)
        print(json.dumps({'turn':i,'context':item('context-info').inner_text(),'history':item('history').inner_text()}))
    expect(item('context-info')).to_contain_text('1 previous turns in context')
    item('clear-history').click()
    expect(item('history').locator('.llm-message')).to_have_count(0)
    expect(item('generate')).to_be_enabled()
    assert not errors, errors
    print('Real Instruct checkpoint, two conversation turns, context replay and reset passed')
    browser.close()
