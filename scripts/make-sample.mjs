// Generates data/sample-*.json: a SAMPLE snapshot in the same shape as api.data.gov.my,
// used only when the live API cannot be reached. Values are illustrative, not real readings.
import fs from "node:fs";
const S = [
 ["Sg. Golok di Rantau Panjang","Pasir Mas","Kelantan","Sg. Golok",6.02,101.98,9.84,0.06,7.0,7.6,8.4,9.0],
 ["Sg. Kelantan di Jambatan Guillemard","Tanah Merah","Kelantan","Sg. Kelantan",5.77,102.15,27.1,0.09,19.0,21.0,22.5,25.0],
 ["Sg. Kelantan di Kuala Krai","Kuala Krai","Kelantan","Sg. Kelantan",5.53,102.2,27.9,0.05,22.0,25.0,26.0,28.0],
 ["Sg. Galas di Dabong","Kuala Krai","Kelantan","Sg. Kelantan",5.38,102.02,42.6,0.03,35.0,38.0,40.0,43.0],
 ["Sg. Lebir di Tualang","Kuala Krai","Kelantan","Sg. Kelantan",5.3,102.25,37.2,0.02,32.0,35.0,38.5,40.0],
 ["Sg. Kelantan di Pasir Mas","Pasir Mas","Kelantan","Sg. Kelantan",6.05,102.14,8.1,0.04,5.0,6.0,7.0,7.5],
 ["Sg. Besut di Jerteh","Besut","Terengganu","Sg. Besut",5.73,102.49,6.3,0.03,3.5,4.5,5.2,5.8],
 ["Sg. Terengganu di Kuala Terengganu","Kuala Terengganu","Terengganu","Sg. Terengganu",5.32,103.13,2.6,0.01,1.2,2.4,2.8,3.0],
 ["Sg. Dungun di Jerangau","Dungun","Terengganu","Sg. Dungun",4.84,103.2,17.9,0.02,13.0,16.0,17.5,18.5],
 ["Sg. Kemaman di Air Putih","Kemaman","Terengganu","Sg. Kemaman",4.23,103.3,9.6,0.0,7.0,9.0,10.0,10.4],
 ["Sg. Pahang di Temerloh","Temerloh","Pahang","Sg. Pahang",3.45,102.42,33.1,0.01,28.0,32.0,34.0,35.5],
 ["Sg. Pahang di Pekan","Pekan","Pahang","Sg. Pahang",3.49,103.39,4.0,0.0,2.5,3.8,4.2,4.6],
 ["Sg. Kuantan di Bukit Kenau","Kuantan","Pahang","Sg. Kuantan",3.9,103.18,12.1,-0.01,10.0,13.0,14.0,15.0],
 ["Sg. Jelai di Kuala Lipis","Lipis","Pahang","Sg. Pahang",4.18,102.05,65.2,0.0,60.0,66.0,68.0,70.0],
 ["Sg. Muar di Buloh Kasap","Segamat","Johor","Sg. Muar",2.55,102.77,8.9,0.01,6.0,8.5,9.0,9.5],
 ["Sg. Segamat di Segamat","Segamat","Johor","Sg. Muar",2.51,102.81,16.2,0.0,13.0,16.5,17.2,18.0],
 ["Sg. Johor di Rantau Panjang","Kota Tinggi","Johor","Sg. Johor",1.78,103.73,3.0,-0.01,2.0,3.5,4.0,4.5],
 ["Sg. Klang di Taman Sri Muda","Petaling","Selangor","Sg. Klang",3.02,101.53,2.1,0.0,1.5,2.6,3.0,3.6],
 ["Sg. Langat di Dengkil","Sepang","Selangor","Sg. Langat",2.86,101.68,6.4,0.0,5.0,7.0,7.5,8.0],
 ["Sg. Selangor di Rantau Panjang","Kuala Selangor","Selangor","Sg. Selangor",3.4,101.44,4.4,0.0,3.0,4.5,5.0,5.5],
 ["Sg. Bernam di Tanjung Malim","Muallim","Perak","Sg. Bernam",3.71,101.21,38.0,0.0,35.0,39.0,40.0,40.5],
 ["Sg. Kedah di Alor Setar","Kota Setar","Kedah","Sg. Kedah",6.12,100.37,2.7,0.02,1.8,2.4,2.6,2.9],
 ["Sg. Muda di Ladang Victoria","Kuala Muda","Kedah","Sg. Muda",5.52,100.43,3.9,0.0,3.0,4.4,4.8,5.2],
 ["Sg. Perlis di Kangar","Kangar","Perlis","Sg. Perlis",6.44,100.2,2.4,0.01,1.6,2.2,2.5,2.7],
 ["Sg. Perak di Kuala Kangsar","Kuala Kangsar","Perak","Sg. Perak",4.77,100.94,31.5,0.0,28.0,32.0,33.0,34.0],
 ["Sg. Kinta di Ipoh","Kinta","Perak","Sg. Perak",4.6,101.09,36.0,0.0,34.0,36.5,37.2,38.0],
 ["Sg. Perak di Teluk Intan","Hilir Perak","Perak","Sg. Perak",4.02,101.02,2.8,0.0,2.0,3.2,3.6,4.0],
 ["Sg. Dinding di Lumut","Manjung","Perak","Sg. Dinding",4.23,100.63,1.6,0.0,1.0,2.0,2.4,2.8],
 ["Sg. Linggi di Pengkalan Kempas","Port Dickson","Negeri Sembilan","Sg. Linggi",2.58,101.98,1.9,0.0,1.5,2.4,2.7,3.0],
 ["Sg. Melaka di Batu Hampar","Melaka Tengah","Melaka","Sg. Melaka",2.2,102.25,3.1,0.0,2.0,3.4,3.7,4.0],
 ["Sg. Kinabatangan di Bukit Garam","Kinabatangan","Sabah","Sg. Kinabatangan",5.5,117.9,9.6,0.01,7.0,9.5,10.0,10.5],
 ["Sg. Padas di Beaufort","Beaufort","Sabah","Sg. Padas",5.35,115.75,4.4,0.0,3.0,5.0,5.5,6.0],
 ["Sg. Rajang di Kapit","Kapit","Sarawak","Sg. Rajang",2.02,112.93,8.7,0.0,6.0,10.0,12.0,13.0],
 ["Sg. Sarawak di Kuching","Kuching","Sarawak","Sg. Sarawak",1.55,110.35,1.7,0.0,1.2,2.4,2.7,3.0],
 ["Sg. Baram di Marudi","Marudi","Sarawak","Sg. Baram",4.18,114.32,5.3,0.01,3.5,5.2,5.6,6.0]];
const at = "2026-12-01 19:30:00";
const out = S.map((r,i)=>({station_id:`S${String(i+1).padStart(4,"0")}`,station_name:r[0],district:r[1],state:r[2],main_basin:r[3],sub_basin:r[3],latitude:r[4],longitude:r[5],
 water_level_current:r[6],water_level_increment:r[7],water_level_trend:r[7]>0.005?"UP":r[7]<-0.005?"DOWN":"STEADY",water_level_normal_level:r[8],water_level_alert_level:r[9],water_level_warning_level:r[10],water_level_danger_level:r[11],
 water_level_update_datetime:at,rainfall_latest_1hr:r[7]>0.02?12:1,rainfall_total_today:r[7]>0.02?86:8,rainfall_update_datetime:at}));
fs.writeFileSync("data/sample-flood-warning.json",JSON.stringify(out,null,1));
const w=[{warning_issue:{issued:"2026-12-01T18:00:00",title_bm:"Amaran Hujan Berterusan (Bahaya)",title_en:"Continuous Rain Warning (Danger)"},valid_from:"2026-12-01T18:00:00",valid_to:"2026-12-04T23:59:00",
 heading_bm:"Hujan berterusan dijangka berlaku sehingga 4 Disember",heading_en:"Continuous rain expected until 4 December",
 text_bm:"Kelantan (semua jajahan) dan Terengganu (Besut, Setiu, Kuala Nerus).",text_en:"Kelantan (all districts) and Terengganu (Besut, Setiu, Kuala Nerus).",instruction_bm:"",instruction_en:""},
 {warning_issue:{issued:"2026-12-01T17:00:00",title_bm:"Amaran Angin Kencang dan Laut Bergelora",title_en:"Strong Winds and Rough Seas Warning"},valid_from:"2026-12-01T17:00:00",valid_to:"2026-12-03T23:59:00",
 heading_bm:"Ombak setinggi 4.5 meter",heading_en:"Waves up to 4.5 metres",text_bm:"Perairan Kelantan, Terengganu dan Pahang.",text_en:"Waters off Kelantan, Terengganu and Pahang.",instruction_bm:"",instruction_en:""}];
fs.writeFileSync("data/sample-weather-warning.json",JSON.stringify(w,null,1));
console.log(out.length,"sample stations");
