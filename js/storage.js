const store=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},read=(k,d)=>{try{return localStorage.getItem(k)||d}catch(e){return d}};
