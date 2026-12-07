const fs=require('fs'),ts=require('typescript'),dir='src/Modules/UI';const keys=new Set();
for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.tsx'))){const path=dir+'/'+file,source=fs.readFileSync(path,'utf8'),ast=ts.createSourceFile(path,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),edits=[];let used=false;
const add=(node,text)=>{edits.push({start:node.getStart(ast),end:node.end,text});used=true;};const call=key=>{keys.add(key);return 't('+JSON.stringify(key)+')';};
function visit(n){if(ts.isJsxText(n)){const raw=n.getText(ast),text=raw.replace(/\s+/g,' ').trim();if(text&&/[A-Za-zÁÉÍÓÚáéíóúñ¿]/.test(text)){add(n,'{'+call(text)+'}');return;}}
if(ts.isJsxAttribute(n)&&n.initializer&&ts.isStringLiteral(n.initializer)&&['aria-label','placeholder','title','alt'].includes(n.name.getText(ast))&&n.initializer.text){add(n.initializer,'{'+call(n.initializer.text)+'}');return;}
if(ts.isJsxExpression(n)&&n.expression){const attr=ts.isJsxAttribute(n.parent)?n.parent.name.getText(ast):'';if(!attr||['aria-label','placeholder','title','alt'].includes(attr)){
 const scan=x=>{if(ts.isStringLiteral(x)){add(x,call(x.text));return;}if(ts.isConditionalExpression(x)){scan(x.whenTrue);scan(x.whenFalse);}else if(ts.isBinaryExpression(x)&&x.operatorToken.kind===ts.SyntaxKind.PlusToken){scan(x.left);scan(x.right);}else if(ts.isIdentifier(x)&&['label','error','notice','message'].includes(x.text)){add(x,'t('+x.text+')');}};scan(n.expression);
}}
if(ts.isCallExpression(n)&&n.expression.getText(ast)==='t'&&n.arguments[0]&&ts.isStringLiteral(n.arguments[0]))keys.add(n.arguments[0].text);
ts.forEachChild(n,visit);}
visit(ast);const unique=edits.filter((e,i)=>!edits.some((o,j)=>j!==i&&o.start<=e.start&&o.end>=e.end&&(o.start!==e.start||j<i)));let out=source;for(const e of unique.sort((a,b)=>b.start-a.start))out=out.slice(0,e.start)+e.text+out.slice(e.end);if(used&&!/import\s*\{[^}]*\bt\b[^}]*\}\s*from\s*['"]\.\/i18n/.test(out))out="import {t} from './i18n';\n"+out;fs.writeFileSync(path,out);}
fs.mkdirSync(dir+'/locales',{recursive:true});fs.writeFileSync(dir+'/locales/es.json',JSON.stringify(Object.fromEntries([...keys].sort().map(k=>[k,k])),null,2)+'\n');console.log('Extracted',keys.size,'UI messages');
