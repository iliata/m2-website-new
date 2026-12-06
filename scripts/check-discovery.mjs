/** Помощникът за избор: три пътя на посетител (баня, светъл под, точен код), сравнение и връзка към визуализатора. */
process.env.PLAYWRIGHT_BROWSERS_PATH ??= 'D:/dev-cache/ms-playwright';
const { chromium } = await import('playwright');
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
const base = process.argv[2] || 'http://localhost:3000';
const prefix = process.argv[3] || 'discovery';
const output = 'screenshots/discovery';
const exactCode = '6965283119737864212';

async function run() {
  await mkdir(output, { recursive: true });
  const b = await chromium.launch();
  const metrics = [];
  for (const [persona, width, height, work] of [
    ['bathroom',390,844,async (p,tap) => {
      await p.goto(base+'/pomoshtnik',{waitUntil:'networkidle'});
      await tap(p.locator('.discovery-rooms').getByRole('link',{name:'Баня',exact:true}));
      await tap(p.getByRole('link',{name:/^Умивалник/}));
      await p.getByRole('heading',{name:'8 предложения за начало'}).waitFor();
      assert.equal(await p.locator('.discovery-result[data-kind=basins]').count(),8);
    }],
    ['light-floor',390,844,async (p,tap) => {
      await p.goto(base+'/pomoshtnik',{waitUntil:'networkidle'});
      await tap(p.locator('.discovery-rooms').getByRole('link',{name:'Хол',exact:true}));
      await tap(p.locator('.discovery-kind').filter({hasText:'Дървесен вид'}));
      await tap(p.getByRole('link',{name:'Светло дърво'}));
      await p.waitForURL(/vizhiya=light-wood/);
      await p.locator('.discovery-result-copy > p').filter({hasText:'Светло дърво'}).first().waitFor();
      await p.getByRole('heading',{name:'8 предложения за начало'}).waitFor();
      assert.equal(await p.locator('.discovery-result[data-kind=floors]').count(),8);
      assert.equal(await p.locator('.discovery-result-copy > p').filter({hasText:'Светло дърво'}).count(),8);
    }],
    ['exact-code',1440,940,async (p) => {
      // Търсенето вече е в горната лента; точният код води направо към варианта.
      await p.goto(base+'/tarsene?q='+exactCode,{waitUntil:'domcontentloaded'});
      await p.waitForURL(/\/podove\/laminat\/balterio.*\?tsvyat=.*oak-urban/iu);
      await p.getByRole('heading',{level:1}).waitFor();
      assert.match(await p.getByRole('heading',{level:1}).innerText(),/Balterio Vitality Jumbo Aqua/);
    }]
  ]) {
    const p = await b.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1,reducedMotion:'reduce'});
    const errors = [];
    p.on('pageerror',error=>errors.push(error.message));
    await p.goto(base,{waitUntil:'networkidle'});
    let steps=0;
    const start=performance.now();
    const tap=async loc=>{steps++;await loc.click()};
    const fill=async(loc,value)=>{steps++;await loc.fill(value)};
    await work(p,tap,fill);
    const elapsed=performance.now()-start;
    assert.ok(elapsed < 60000);
    assert.deepEqual(errors,[]);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth > innerWidth),false);
    metrics.push({persona,steps,seconds:Number((elapsed/1000).toFixed(2)),picks:await p.locator('.discovery-result').count()});
    const result = await p.locator('.discovery-results').count();
    await p.waitForLoadState('networkidle');
    if(result) await p.locator('.discovery-results').scrollIntoViewIfNeeded();
    await p.screenshot({path:output+'/'+prefix+'-'+persona+'.png'});
    if (persona==='light-floor') {
      const buttons=p.locator('.discovery-result').getByRole('button',{name:/Сравни /});
      await buttons.nth(0).click();
      await buttons.nth(1).click();
      await p.getByRole('link',{name:'Сравнете продуктите'}).click();
      await p.waitForURL(/sravnenie\?artikuli=/);
      await p.getByRole('table').waitFor();
      assert.equal(await p.getByRole('columnheader').count(),3);
      assert.ok(await p.getByRole('rowheader',{name:'Цена',exact:true}).isVisible());
      await p.waitForLoadState('networkidle');
      await p.screenshot({ path: output + '/' + prefix + '-compare.png' });
      const back = p.getByRole('link', { name: 'Към помощника' });
      assert.match(await back.getAttribute('href'), /vizhiya=light-wood/);
      await p.getByRole('link', { name: /^Премахнете .* от сравнението$/ }).first().click();
      await p.getByText('Добавете още един продукт от същия вид за сравнение.').waitFor();
      await p.goto(base+'/tarsene?q='+encodeURIComponent('светъл под с дървесен вид за хол'),{waitUntil:'domcontentloaded'});
      await p.waitForURL(/pomoshtnik\?.*vizhiya=light-wood/);
      const studio=p.locator('.discovery-result').getByRole('link',{name:'Пробвайте на снимка'}).first();
      await studio.click();
      await p.waitForURL(/vizualizator\?material=item-\d+#snimka/);
      await p.getByRole('button',{name:'Качете снимка'}).waitFor();
    }
    await p.close();
  }
  const extra = await b.newPage({ viewport: { width: 1440, height: 980 }, reducedMotion: 'reduce' });
  await extra.goto(base + '/pomoshtnik', { waitUntil: 'networkidle' });
  await extra.screenshot({ path: output + '/' + prefix + '-room-picker.png' });
  const fixtures = [
    ['tubs', /крака за вана|корито/iu],
    ['furniture', /^(?!.*(?:шкаф|етажерка|чекмедж)).+$/iu],
  ];
  for (const [kind, accessory] of fixtures) {
    await extra.goto(base + '/pomoshtnik?pomeshtenie=banya&vid=' + kind, { waitUntil: 'domcontentloaded' });
    const suggestions = await extra.locator('.discovery-result h3').allTextContents();
    assert.ok(suggestions.length >= 5, kind);
    assert.ok(suggestions.every((name) => !accessory.test(name)), kind + ': unsuitable suggestion');
  }
  await extra.close();
  console.log(JSON.stringify(metrics, null, 2));
  await writeFile(output+'/'+prefix+'-metrics.json',JSON.stringify(metrics,null,2));
  await b.close();
}

run().catch((error) => { console.error(error); process.exit(1); });
