function isFlood(k){return k.slice(5)>='05-01'&&k.slice(5)<='09-30'}
function daysBetween(a,b){return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000)}
