import apiClient from "./index";

// 取得全台縣市字典
export const getCityList = () => {
  return apiClient.get("/station/cities");
};

// 取得 BigQuery 場站座標（遺失車定位查站）
export const getStationLocatorList = () => {
  return apiClient.get("/station/locator");
};