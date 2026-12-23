import { strict as assert } from 'node:assert'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'

const source=readFileSync(new URL('../MATHS.md',import.meta.url),'utf8')
const normalize=tex=>tex.trim().replace(/\s+/g,' ')

// GitHub can leave a math fence as literal code when a details element also contains inline math.
// In those folds use a centered, code-delimited expression with \displaystyle for full-size fractions.
function readFormulas() {
  const formulas=[]
  const tokens=/<details\b[^>]*>|<\/details>|^```math\n([^`]+)\n```$|\$`([^`]+)`\$|\$+/gm
  let depth=0,folds=0
  for(const match of source.matchAll(tokens)){
    const [token,block,inline]=match
    const line=source.slice(0,match.index).split('\n').length
    const where='MATHS.md line '+line
    if(token.startsWith('<details')){depth++;folds++;continue}
    if(token==='</details>'){assert.ok(depth>0,where+' has an unmatched closing tag');depth--;continue}
    assert.ok(block||inline,where+' has an unprotected dollar sign. Use a code-delimited expression for GitHub.')
    const tex=normalize(block||inline)
    assert.doesNotMatch(tex,/\\operatorname\b/,where+' uses a macro rejected by GitHub. Use \\mathrm for function names.')
    assert.doesNotMatch(tex,/<[a-zA-Z]/,where+' may be parsed as HTML. Use \\lt for a comparison.')
    if(depth)assert.ok(!block,where+' has a math fence inside a fold. Use a centered \\displaystyle expression.')
    formulas.push({line,tex,display:!!block||tex.startsWith('\\displaystyle'),folded:depth>0})
  }
  assert.equal(depth,0,'Unclosed derivation in MATHS.md')
  return {formulas,folds}
}

test('The flight mathematics uses GitHub-safe delimiters in prose, tables and collapsible derivations',()=>{
  const {formulas,folds}=readFormulas()
  assert.ok(folds>0&&formulas.some(f=>f.folded&&f.display))
  assert.ok(formulas.some(f=>!f.folded&&f.display)&&formulas.some(f=>!f.display))
})

// The network check is opt-in. A local branch can legitimately differ from the published main branch.
if(process.argv.includes('--github'))test('Every published equation matches its source on GitHub',{timeout:120000},async()=>{
  const {chromium}=await import('playwright')
  const {formulas,folds}=readFormulas()
  const chrome=existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||(chrome?'chrome':undefined)})
  try {
    const page=await browser.newPage()
    const response=await page.goto('https://github.com/FrankYang0610/universe/blob/main/MATHS.md',{waitUntil:'domcontentloaded',timeout:60000})
    assert.equal(response.status(),200)
    const article=page.locator('article.markdown-body').first()
    await article.waitFor()
    assert.equal(await article.locator('details').count(),folds)
    await article.locator('details').evaluateAll(items=>items.forEach(item=>{item.open=true}))
    const selector='article.markdown-body math-renderer'
    assert.equal(await page.locator(selector).count(),formulas.length,'GitHub did not recognize every formula in the local file')
    await page.waitForFunction(s=>[...document.querySelectorAll(s)].every(el=>el.querySelector('math,.flash-error')),selector)
    const published=await page.locator(selector).evaluateAll(items=>items.map(el=>{
      const math=el.querySelector('math')
      return {
        tex:math?.getAttribute('data-latex')??'',
        error:el.querySelector('merror,.flash-error')?.textContent,
        display:math?.getAttribute('display')==='block'||!!el.closest('[align="center"]'),
        folded:!!el.closest('details'),
        visible:el.offsetWidth>0&&el.offsetHeight>0,
        rows:el.querySelectorAll('mtr').length
      }
    }))
    for(const [i,actual] of published.entries()){
      const {line,tex,display,folded}=formulas[i],where='MATHS.md line '+line
      assert.ok(!actual.error,where+' failed to render. '+actual.error)
      assert.equal(normalize(actual.tex),tex,where)
      assert.equal(actual.display,display,where)
      assert.equal(actual.folded,folded,where)
      assert.ok(actual.visible,where+' has no visible output')
      if(/\\begin\{(aligned|pmatrix)\}/.test(tex))assert.equal(actual.rows,tex.split('\\\\').length,where+' lost a row')
    }
    console.log('Verified '+formulas.length+' expressions and '+folds+' derivations on GitHub.')
  } finally {
    await browser.close()
  }
})
