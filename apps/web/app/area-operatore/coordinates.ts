export function parseCoordinates(lat:string,lng:string){
 const values=[lat,lng].map(v=>v.trim().replace(",","."));
 if(!values.every(v=>/^[+-]?\d+(?:\.\d+)?$/.test(v)))return null;
 const [latitude,longitude]=values.map(Number);
 if(Math.abs(latitude)>90||Math.abs(longitude)>180)return null;
 return {latitude:String(latitude),longitude:String(longitude)};
}
