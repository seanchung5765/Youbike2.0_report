const express = require("express");
const router = express.Router();
const isAuth = require("../middleware/isAuth");
const { useGCPMysql } = require("../service/cloudSql");
const bigquery = require("../service/bigQueryDb");

function getNowDay() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  return `${year}-${month.toString().padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
}

router.get("/catch_4/:city/:status", isAuth, async (req, res, next) => {
  try {
    const { city, status } = req.params;
    const nowday = getNowDay();

    const sql = `SELECT DATE_FORMAT(updated_at, '%Y-%m-%d %H:%i:%s') AS updated_at, data 
                 FROM station_4_test_catch 
                 WHERE updated_at >= '${nowday}'`;

    const ResData = await useGCPMysql(sql);

    const filterRes = ResData.map((items) => {
      const rawData = Array.isArray(items.data) ? items.data : (JSON.parse(items.data) || []);
      const filteredData = rawData
        .filter((item) => item.city === city && String(item.status) === String(status))
        .map((col) => ({ tie_bike: col.tie_bike, station_count: col.station_count }));

      const findTieBike = (val) => filteredData.find((o) => o.tie_bike === val) || { tie_bike: val, station_count: 0 };

      return {
        updated_at: items.updated_at,
        0: findTieBike(0),
        1: findTieBike(1),
        2: findTieBike(2),
      };
    });

    res.status(200).json({ city, status, data: filterRes });
  } catch (error) {
    next(error);
  }
});

router.get("/cities", isAuth, async (req, res) => {
  try {
    const query = `
      SELECT 
        r.id, 
        r.name, 
        r.codes, 
        r.report_group_id, 
        g.name AS report_group_name 
      FROM regions r 
      LEFT JOIN report_groups g ON r.report_group_id = g.id 
      WHERE r.status = 'active'
      ORDER BY r.id ASC
    `;
    const rows = await useGCPMysql(query);

    res.json({ success: true, data: rows });
  } catch (error) {
    console.error("取得縣市字典失敗:", error);
    res.status(500).json({ success: false, message: "伺服器錯誤" });
  }
});

// 取得 BigQuery 場站座標（供客服遺失車定位查最近 5 站使用）
router.get("/locator", isAuth, async (req, res, next) => {
  try {
    const query = `
      SELECT
        CAST(s_no AS STRING) AS station_no,
        city_id,
        district_id,
        s_name_tw AS station_name,
        coordinates_lat AS lat,
        coordinates_lng AS lng,
        s_address_tw AS address
      FROM \`upheld-now-268802.yb2.station\`
      WHERE coordinates_lat IS NOT NULL
        AND coordinates_lng IS NOT NULL
        AND coordinates_lat != 0
        AND coordinates_lng != 0
        AND (s_status = 1 OR s_status IS NULL)
    `;

    const [rows] = await bigquery.query({ query });
    res.status(200).json({ success: true, data: rows || [] });
  } catch (error) {
    console.error("查詢 BigQuery 場站座標失敗:", error);
    next(error);
  }
});

module.exports = router;