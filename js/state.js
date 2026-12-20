function createAppState(read){let loc=null;try{loc=JSON.parse(read('tide-location','null'))}catch(e){}return {loc,forecast:null,loaded:0,request:0,geoToken:0}}
