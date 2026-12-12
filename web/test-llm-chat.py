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
    page.locator('#apps-menu-button').click()
    page.locator('#app-smollm').click()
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
    # Benchmark is isolated from chat and inspector; exported values are measured.
    before_history = item('history').inner_text()
    before_prompt = item('prompt').input_value()
    item('benchmark').locator('summary').click()
    item('bench-prompt').fill('Once upon a time')
    item('bench-count').fill('3')
    item('bench-repeats').fill('2')
    item('bench-run').click()
    expect(item('bench-status')).to_contain_text('Benchmark complete', timeout=180000)
    expect(item('bench-results').locator('tr')).to_have_count(2)
    assert item('history').inner_text() == before_history
    assert item('prompt').input_value() == before_prompt
    with page.expect_download() as downloaded:
        item('bench-export').click()
    report = json.loads(Path(downloaded.value.path()).read_text())
    assert report['schema'] == 'fjson-llm-benchmark-1'
    row = report['reports'][0]
    assert row['backend'] == 'cpu'
    assert row['repeats'] == 2 and row['newTokens'] == 3
    assert len(row['runs']) == 2 and row['arenaBytes'] > 0
    assert row['prepareMs'] > 0 and row['loadMs'] >= row['prepareMs']
    for run in row['runs']:
        assert run['ttftMs'] >= run['prefillMs'] > 0
        assert run['decodeTokensPerSecond'] > 0
        assert len(run['outputIds']) == 3
    assert row['runs'][0]['outputIds'] == row['runs'][1]['outputIds']
    print('Real CPU benchmark: '+json.dumps(row), flush=True)
    item('clear-history').click()
    expect(item('history').locator('.llm-message')).to_have_count(0)
    expect(item('generate')).to_be_enabled()
    item('bench-clear').click()
    expect(item('bench-results').locator('tr')).to_have_count(0)
    expect(item('bench-export')).to_be_disabled()
    assert not errors, errors
    print('Real Instruct checkpoint, two conversation turns, context replay and reset passed')
    browser.close()
