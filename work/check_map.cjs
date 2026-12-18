const {chromium}=require('playwright');
const {pathToFileURL}=require('url'), path=require('path');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await b.newPage({viewport:{width:1440,height:951}});
 const src=path.resolve(__dirname,'../output/Roads-81.svg');
 await page.goto(pathToFileURL(src).href);
 if(await page.locator('parsererror').count()||await page.locator('svg path').count()<20)throw new Error('SVG');
 await page.screenshot({path:src.replace('svg','png')});
}finally{await b.close()}
})();
