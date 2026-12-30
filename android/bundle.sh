#!/bin/bash
# The same page for old phones (Android System WebView 66 to 91). Run this after changing anything in assets/www.
set -e; cd "$(dirname "$0")/app/src/main/assets/www"; mkdir -p old; B="npx -y esbuild@0.25.0 --target=chrome66 --log-level=warning"
$B app.js --bundle --format=iife --outfile=old/app.js --banner:js="if(!Array.prototype.at)Array.prototype.at=String.prototype.at=function(i){return this[i<0?this.length+i:i]};if(!String.prototype.replaceAll)String.prototype.replaceAll=function(a,b){return this.split(a).join(b)};if(!Promise.allSettled)Promise.allSettled=l=>Promise.all(l.map(p=>Promise.resolve(p).then(value=>({status:'fulfilled',value}),reason=>({status:'rejected',reason}))));if(!Element.prototype.replaceChildren)Element.prototype.replaceChildren=function(...a){this.innerHTML='';this.append(...a)};"
$B old.css --outfile=/tmp/old.css; $B style.css --outfile=old/style.css; cat /tmp/old.css >> old/style.css
