function createWeatherService({state,$,fetchForecast,validForecast,store,showWeather,renderStatus=showWeather}){
async function loadWeather(){
 if(!state.loc)return;
 const id=++state.request,target=state.loc;
 $('place').textContent=target.name;
 $('weatherMsg').textContent='';
 state.forecastRefreshingLoc=target;renderStatus();
 try{
  const forecast=await fetchForecast(target);
  if(id!==state.request||target!==state.loc)return;
  if(!validForecast(forecast))throw Error('数据缺失');
  state.forecast=forecast;state.loaded=Date.now();state.forecastFailedLoc=null;
  store('tide-weather-cache',JSON.stringify({loc:target,forecast,loaded:state.loaded}));
 }catch(e){
  if(id!==state.request||target!==state.loc)return;
  state.forecastFailedLoc=target;
 }finally{
  if(id===state.request&&target===state.loc){
   state.forecastRefreshingLoc=null;showWeather();
  }
 }
}
return {loadWeather};
}
