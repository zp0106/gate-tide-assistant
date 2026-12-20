function waterAddress(v){try{let u=new URL(v);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null}catch(e){return null}}
