'use strict';
// The offline editor reads a whole file before it adds a single undo entry.
const csvLimits={bytes:16*1024*1024,rows:100000,columns:256,cells:1000000};

async function readCSV(file,source){
 if(file.size>csvLimits.bytes)throw Error('CSV 文件过大，请分成不超过 16 MiB 的文件后再导入。');
 const bytes=await file.arrayBuffer();
 let text;
 try{
  // Leave the optional first BOM for parseCSV so a second one is rejected.
  text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)
 }catch{throw Error('无法读取 CSV 文件，请确认文件使用 UTF-8 编码。')}
 return parseCSV(text,source)
}

function csvError(row,...columns){
 const location=columns.map(n=>'第 '+n+' 列').join('和');
 return Error('CSV 文件中的数据有误，请检查第 '+row+' 行的'+location+'。')
}

function parseCSV(str,source={}){
 const START=0,BARE=1,QUOTED=2,AFTER_QUOTE=3;
 const columns=new Map(),rows=[],records=[];
 let state=START,start=str.startsWith('\uFEFF')?1:0,line=1,headerLine,header,row=[];
 function finishField(end){
  const column=row.length+1;
  if(header&&column>header.length)throw csvError(line,column);
  if(column>csvLimits.columns)throw Error('CSV 表头最多允许 256 列，请减少列数后再导入。');
  const value=state===AFTER_QUOTE?str.slice(start+1,end-1).replaceAll('""','"'):str.slice(start,end);
  if(header){row.push(value);return}
  const key=value.trim();
  if(!key||/[\r\n]/.test(value)||['__proto__','prototype','constructor'].includes(key))throw csvError(line,column);
  if(columns.has(key))throw csvError(line,columns.get(key),column);
  columns.set(key,column);row.push(key)
 }
 function finishRow(end){
  // A blank line counts in spreadsheet positions. A quoted empty cell is real data.
  if(!row.length&&state===START)return;
  finishField(end);
  if(!header){
   if(row.length<2)throw csvError(line,2);
   header=row;headerLine=line
  }else{
   if(row.length<header.length)throw csvError(line,row.length+1);
   if(records.length>=csvLimits.rows||(records.length+1)*header.length>csvLimits.cells)
    throw Error('CSV 数据区最多允许 10 万行、100 万个单元格，请拆分文件后再导入。');
   records.push(Object.fromEntries(header.map((key,i)=>[key,row[i]])));
   rows.push(line)
  }
  row=[]
 }
 for(let i=start;i<str.length;i++){
  const ch=str[i];
  if(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\uFEFF]/.test(ch))throw csvError(line,row.length+1);
  if(state===QUOTED){
   if(ch==='"')state=AFTER_QUOTE;
   continue
  }
  if(ch===','||ch==='\r'||ch==='\n'){
   if(ch===',')finishField(i);
   else{
    finishRow(i);
    if(ch==='\r'&&str[i+1]==='\n')i++;
    line++
   }
   start=i+1;state=START
  }else if(ch==='"'){
   if(state===BARE)throw csvError(line,row.length+1);
   // At field start this opens a quote. After a quote this completes an escaped "".
   state=QUOTED
  }else{
   if(state===AFTER_QUOTE)throw csvError(line,row.length+1);
   state=BARE
  }
 }
 if(state===QUOTED)throw csvError(line,row.length+1);
 finishRow(str.length);
 if(!header)throw csvError(1,1);
 if(!records.length)throw csvError(headerLine+1,1);
 source.columns=columns;source.rows=rows;
 return records
}

function csvNumber(value,limit,row,column){
 const parts=/^[ \t]*-?([0-9]+)(?:\.([0-9]+))?[ \t]*$/.exec(value);
 if(!parts)throw csvError(row,column);
 // Check the fractional digits at the boundary before Number rounds them away.
 const whole=Number(parts[1]);
 if(whole>limit||whole===limit&&/[1-9]/.test(parts[2]||''))throw csvError(row,column);
 return Number(value)
}

function csvPoints(records,source,xKey,yKey,nameKey,geographic){
 if(!xKey||!yKey||xKey===yKey)throw Error('请选择两个不同的横纵坐标字段。');
 const colX=source.columns.get(xKey),colY=source.columns.get(yKey);
 return records.map((record,i)=>{
  const line=source.rows[i];
  const a=csvNumber(record[xKey],geographic?180:1e7,line,colX);
  const b=csvNumber(record[yKey],geographic?90:1e7,line,colY);
  const [x,y]=geographic?projectCoord([a,b]):pt(a,b);
  if(!Number.isFinite(x)||Math.abs(x)>1e7)throw csvError(line,colX);
  if(!Number.isFinite(y)||Math.abs(y)>1e7)throw csvError(line,colY);
  const name=(record[nameKey]??'').slice(0,300),attrs={...record};
  // Only consume the chosen standard label. Preserve other fields and long originals.
  if((nameKey==='name'||nameKey==='名称')&&name===record[nameKey])delete attrs[nameKey];
  return {type:'vector',id:id(),x,y,name,attrs}
 })
}
