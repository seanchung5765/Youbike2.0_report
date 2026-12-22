<template>
  <div class="container-fluid px-0">
    <!-- 一般載入遮罩 -->
    <loading
      v-model:active="isLoading"
      :can-cancel="false"
      :is-full-page="true"
    />

    <!-- 批次查詢全螢幕遮罩（防止使用者亂點） -->
    <div v-if="batchProgress.active" class="batch-overlay">
      <div
        class="card shadow-lg border-0 text-center p-4"
        style="min-width: 340px; max-width: 90vw"
      >
        <div class="spinner-border text-primary mx-auto mb-3" role="status"></div>
        <h5 class="fw-bold mb-2">批次查詢處理中，請稍候...</h5>
        <div class="mb-2">
          第 <b>{{ batchProgress.current }}</b> / <b>{{ batchProgress.total }}</b> 筆
        </div>
        <div v-if="batchProgress.detail" class="small text-muted mb-3 text-break">
          {{ batchProgress.detail }}
        </div>
        <div class="progress mb-3" style="height: 10px">
          <div
            class="progress-bar progress-bar-striped progress-bar-animated"
            role="progressbar"
            :style="{
              width:
                batchProgress.total > 0
                  ? `${Math.round((batchProgress.current / batchProgress.total) * 100)}%`
                  : '0%',
            }"
          ></div>
        </div>
        <button
          type="button"
          class="btn btn-sm btn-outline-danger"
          @click="cancelBatch"
        >
          取消批次查詢
        </button>
      </div>
    </div>

    <div class="row mx-0 mb-2">
      <h1 class="report-h1 fw-bold">遺失車定位查站</h1>
    </div>

    <!-- 查詢與批次操作區 -->
    <div
      class="card border-0 shadow-sm mb-3"
      :class="{ 'bg-dark text-light': ischange, 'bg-white': !ischange }"
    >
      <div class="card-body">
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-2 gap-2">
          <label for="gpsInput" class="form-label fw-bold mb-0">
            請輸入 GPS 座標
          </label>
          <span class="small text-muted">
            已載入場站數：<b>{{ stations.length }}</b>（僅顯示距離 ≤ 50 公尺場站）
          </span>
        </div>

        <input
          id="gpsInput"
          v-model="gpsText"
          type="text"
          class="form-control form-control-lg font-monospace"
          placeholder="例：25 05.6018N, 121 31.1543E 或 25.02605, 121.5436"
          spellcheck="false"
          autocomplete="off"
          @keyup.enter="handleSingleSearch"
        />

        <div class="d-flex flex-wrap align-items-center gap-2 mt-3">
          <button
            type="button"
            class="btn btn-danger fw-bold px-4"
            @click="handleSingleSearch"
          >
            查詢最近 3 站
          </button>

          <button
            type="button"
            class="btn btn-outline-secondary"
            @click="handleClear"
          >
            清除
          </button>

          <label class="btn btn-success fw-bold mb-0" for="batchFileInput">
            批次查詢
          </label>
          <input
            id="batchFileInput"
            ref="batchFileRef"
            type="file"
            accept=".xlsx,.xls,.csv"
            class="d-none"
            @change="handleBatchFile"
          />

          <button
            v-if="batchResults.length > 0"
            type="button"
            class="btn btn-primary btn-sm fw-bold ms-md-auto"
            @click="exportBatchExcel"
          >
            匯出查詢結果
          </button>
        </div>
      </div>
    </div>

    <!-- 內嵌地圖區 -->
    <div
      class="card border-0 shadow-sm mb-3"
      :class="{ 'bg-dark text-light': ischange, 'bg-white': !ischange }"
    >
      <div class="card-body">
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-2 gap-2">
          <h2 class="h5 fw-bold mb-0">定位與鄰近場站地圖</h2>
          <div class="small d-flex flex-wrap gap-3">
            <span><span class="legend-dot bg-danger"></span> 遺失車 GPS</span>
            <span><span class="legend-dot bg-warning"></span> 反查地址點</span>
            <span><span class="legend-dot bg-success"></span> 最近場站 1</span>
            <span><span class="legend-dot bg-primary"></span> 最近場站 2、3</span>
          </div>
        </div>
        <div ref="mapContainerRef" class="locator-map rounded-3 border"></div>
      </div>
    </div>

    <!-- 單筆查詢結果 -->
    <div v-if="singleResult" class="row g-3 mb-3">
      <div class="col-12 col-lg-5">
        <div
          class="card border-0 shadow-sm h-100"
          :class="{ 'bg-dark text-light': ischange, 'bg-white': !ischange }"
        >
          <div class="card-body">
            <h2 class="h5 fw-bold mb-3">定位解析結果</h2>
            <dl class="row mb-0 small">
              <dt class="col-5 text-muted">原始輸入 GPS</dt>
              <dd class="col-7 font-monospace text-break">{{ singleResult.raw }}</dd>

              <dt class="col-5 text-muted">緯度 (Lat)</dt>
              <dd class="col-7 font-monospace">{{ singleResult.lat.toFixed(6) }}</dd>

              <dt class="col-5 text-muted">經度 (Lng)</dt>
              <dd class="col-7 font-monospace">{{ singleResult.lng.toFixed(6) }}</dd>

              <dt class="col-5 text-muted">座標地址</dt>
              <dd class="col-7">{{ singleResult.address || "查無地址" }}</dd>

              <dt class="col-5 text-muted">與地址距離（公尺）</dt>
              <dd class="col-7 fw-bold">
                {{
                  singleResult.addressDistanceMeters !== null
                    ? `${singleResult.addressDistanceMeters} m`
                    : "-"
                }}
              </dd>
            </dl>
          </div>
        </div>
      </div>

      <div class="col-12 col-lg-7">
        <div
          class="card border-0 shadow-sm h-100"
          :class="{ 'bg-dark text-light': ischange, 'bg-white': !ischange }"
        >
          <div class="card-body">
            <h2 class="h5 fw-bold mb-3">最近場站（50 公尺內，最多 3 站）</h2>
            <div v-if="singleResult.nearest.length === 0" class="text-muted small">
              50 公尺內無場站。
            </div>
            <div v-else class="list-group">
              <div
                v-for="(st, idx) in singleResult.nearest"
                :key="st.station_no || idx"
                class="list-group-item d-flex justify-content-between align-items-center gap-3 station-item"
                :class="{
                  'list-group-item-success fw-semibold': idx === 0,
                  'bg-dark text-light border-secondary': ischange && idx !== 0,
                }"
                @click="focusStationOnMap(st)"
              >
                <div class="d-flex align-items-center gap-3 min-w-0">
                  <span
                    class="badge rounded-pill d-inline-flex align-items-center justify-content-center"
                    :class="idx === 0 ? 'bg-success' : 'bg-primary'"
                    style="width: 28px; height: 28px"
                  >
                    {{ idx + 1 }}
                  </span>
                  <div class="min-w-0">
                    <div class="text-truncate">
                      {{ st.station_name }}
                      <span class="text-muted small ms-1">({{ st.station_no }})</span>
                    </div>
                    <div class="small text-muted text-truncate">
                      {{ st.address || "無地址資料" }}
                    </div>
                  </div>
                </div>
                <div class="text-end text-nowrap fw-bold fs-6">
                  {{ formatDistance(st.distanceMeters) }}
                </div>
              </div>
            </div>
            <div v-if="singleResult.nearest.length > 0" class="small text-muted mt-2">
              點擊任一場站可將地圖置中至該站位置。
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 批次查詢結果表格（顯示在網頁上） -->
    <div
      v-if="batchResults.length > 0"
      class="card border-0 shadow-sm mb-3"
      :class="{ 'bg-dark text-light': ischange, 'bg-white': !ischange }"
    >
      <div class="card-body">
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
          <h2 class="h5 fw-bold mb-0">
            批次查詢結果（共 {{ batchResults.length }} 筆）
          </h2>
          <button
            type="button"
            class="btn btn-primary btn-sm fw-bold"
            @click="exportBatchExcel"
          >
            匯出 Excel
          </button>
        </div>

        <div class="table-responsive">
          <table
            class="table table-sm table-bordered table-hover align-middle mb-0 small"
            :class="{ 'table-dark': ischange }"
          >
            <thead class="table-light text-center text-nowrap" :class="{ 'table-dark': ischange }">
              <tr>
                <th>#</th>
                <th>車號</th>
                <th>原始輸入 GPS</th>
                <th>地址</th>
                <th>與地址距離(m)</th>
                <th>場站1代號</th>
                <th>最近場站1</th>
                <th>距離1(m)</th>
                <th>場站2代號</th>
                <th>最近場站2</th>
                <th>距離2(m)</th>
                <th>場站3代號</th>
                <th>最近場站3</th>
                <th>距離3(m)</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, idx) in batchResults" :key="idx">
                <td class="text-center">{{ idx + 1 }}</td>
                <td class="text-nowrap">{{ item.carNo || "-" }}</td>
                <td class="font-monospace text-nowrap">{{ item.rawGps }}</td>
                <td style="min-width: 220px">{{ item.address }}</td>
                <td class="text-end">
                  {{ item.addressDistanceMeters !== null ? item.addressDistanceMeters : "-" }}
                </td>
                <td class="font-monospace text-center">{{ item.nearest[0]?.station_no || "" }}</td>
                <td>{{ item.nearest[0]?.station_name || "" }}</td>
                <td class="text-end">
                  {{ item.nearest[0] ? Math.round(item.nearest[0].distanceMeters) : "" }}
                </td>
                <td class="font-monospace text-center">{{ item.nearest[1]?.station_no || "" }}</td>
                <td>{{ item.nearest[1]?.station_name || "" }}</td>
                <td class="text-end">
                  {{ item.nearest[1] ? Math.round(item.nearest[1].distanceMeters) : "" }}
                </td>
                <td class="font-monospace text-center">{{ item.nearest[2]?.station_no || "" }}</td>
                <td>{{ item.nearest[2]?.station_name || "" }}</td>
                <td class="text-end">
                  {{ item.nearest[2] ? Math.round(item.nearest[2].distanceMeters) : "" }}
                </td>
                <td class="text-center text-nowrap">
                  <button
                    v-if="item.valid"
                    type="button"
                    class="btn btn-outline-primary btn-sm py-0 px-2"
                    @click="previewBatchRowOnMap(item)"
                  >
                    檢視地圖
                  </button>
                  <span v-else class="text-muted">無效</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, inject, onMounted, onBeforeUnmount } from "vue";
import * as XLSX from "xlsx";
import ExcelJS from "exceljs";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Loading from "vue-loading-overlay";
import "vue-loading-overlay/dist/css/index.css";
import { useUserStore } from "../../stores/userdata";
import { getStationLocatorList } from "@/api/station";

const MAX_STATION_DISTANCE_M = 50;

const ischange = inject("ischange");
const swal = inject("$swal");
const store = useUserStore();

const isLoading = ref(false);
const gpsText = ref("");
const stations = ref([]);
const singleResult = ref(null);
const batchResults = ref([]);
const batchFileRef = ref(null);

const mapContainerRef = ref(null);
let mapInstance = null;
let markerLayer = null;
let stationMarkerMap = new Map();

const batchProgress = ref({
  active: false,
  current: 0,
  total: 0,
  detail: "",
  cancelled: false,
});

function showError(title) {
  if (swal) {
    swal({ icon: "error", title, showConfirmButton: false, timer: 2200 });
  } else {
    alert(title);
  }
}

function initMap() {
  if (!mapContainerRef.value || mapInstance) return;
  mapInstance = L.map(mapContainerRef.value).setView([25.033964, 121.564468], 13);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(mapInstance);
  markerLayer = L.layerGroup().addTo(mapInstance);
}

function createPinIcon(label, bgColor) {
  return L.divIcon({
    className: "custom-pin-wrapper",
    html: `<div style="
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: ${bgColor};
      color: #fff;
      font-weight: 700;
      font-size: 13px;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 2px solid #fff;
      box-shadow: 0 2px 6px rgba(0,0,0,0.35);
    ">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function renderMapResult(result) {
  if (!mapInstance || !markerLayer) initMap();
  if (!mapInstance || !markerLayer) return;

  markerLayer.clearLayers();
  stationMarkerMap.clear();

  const boundsPoints = [];

  const targetMarker = L.marker([result.lat, result.lng], {
    icon: createPinIcon("車", "#dc3545"),
  })
    .bindPopup(
      `<div style="min-width:180px">
        <b>遺失車 GPS 定位</b><br/>
        座標：${result.lat.toFixed(6)}, ${result.lng.toFixed(6)}<br/>
        地址：${result.address || "查無地址"}<br/>
        與地址距離：${
          result.addressDistanceMeters !== null
            ? `${result.addressDistanceMeters} m`
            : "-"
        }
      </div>`
    )
    .addTo(markerLayer);

  boundsPoints.push([result.lat, result.lng]);

  if (
    Number.isFinite(result.addressLat) &&
    Number.isFinite(result.addressLng)
  ) {
    L.marker([result.addressLat, result.addressLng], {
      icon: createPinIcon("址", "#f59f00"),
    })
      .bindPopup(
        `<div><b>OSM 反查地址位置</b><br/>${result.address || ""}</div>`
      )
      .addTo(markerLayer);
    boundsPoints.push([result.addressLat, result.addressLng]);
  }

  result.nearest.forEach((st, idx) => {
    const color = idx === 0 ? "#198754" : "#0d6efd";
    const marker = L.marker([st.lat, st.lng], {
      icon: createPinIcon(String(idx + 1), color),
    })
      .bindPopup(
        `<div style="min-width:180px">
          <b>${idx + 1}. ${st.station_name}</b><br/>
          代號：${st.station_no}<br/>
          地址：${st.address || "無地址資料"}<br/>
          距離：<b>${formatDistance(st.distanceMeters)}</b>
        </div>`
      )
      .addTo(markerLayer);

    stationMarkerMap.set(st.station_no, marker);
    boundsPoints.push([st.lat, st.lng]);
  });

  if (boundsPoints.length === 1) {
    mapInstance.setView(boundsPoints[0], 17);
  } else if (boundsPoints.length > 1) {
    mapInstance.fitBounds(boundsPoints, { padding: [40, 40], maxZoom: 18 });
  }

  targetMarker.openPopup();
}

function focusStationOnMap(st) {
  if (!mapInstance) return;
  mapInstance.setView([st.lat, st.lng], 18);
  const marker = stationMarkerMap.get(st.station_no);
  if (marker) marker.openPopup();
}

function previewBatchRowOnMap(item) {
  if (!item.valid) return;
  singleResult.value = {
    raw: item.rawGps,
    lat: item.lat,
    lng: item.lng,
    address: item.address,
    addressLat: item.addressLat,
    addressLng: item.addressLng,
    addressDistanceMeters: item.addressDistanceMeters,
    nearest: item.nearest,
  };
  renderMapResult(singleResult.value);
  mapContainerRef.value?.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function loadStationsFromBQ() {
  try {
    isLoading.value = true;
    const res = await getStationLocatorList();
    const rawList = Array.isArray(res.data?.data) ? res.data.data : [];

    const normalized = rawList
      .map((r) => ({
        station_no: String(r.station_no ?? r.s_no ?? ""),
        city_id: Number(r.city_id),
        district_id: String(r.district_id ?? ""),
        station_name: String(r.station_name ?? r.s_name_tw ?? ""),
        lat: Number(r.lat ?? r.coordinates_lat),
        lng: Number(r.lng ?? r.coordinates_lng),
        address: String(r.address ?? r.s_address_tw ?? ""),
      }))
      .filter(
        (s) =>
          Number.isFinite(s.lat) &&
          Number.isFinite(s.lng) &&
          s.lat !== 0 &&
          s.lng !== 0
      );

    const allowedCities = Array.isArray(store.citys) ? store.citys : [];
    if (allowedCities.length === 0) {
      stations.value = normalized;
      return;
    }

    const allowedSet = new Set(
      allowedCities.flatMap((v) => {
        const s = String(v).trim();
        const n = Number(v);
        return Number.isFinite(n) ? [s, String(n)] : [s];
      })
    );

    const filtered = normalized.filter((s) => allowedSet.has(String(s.city_id)));
    stations.value = filtered.length > 0 ? filtered : normalized;
  } catch (err) {
    if (err?.response?.status !== 401) {
      console.error("載入 BigQuery 場站失敗：", err);
      showError("無法取得 BigQuery 場站座標資料");
    }
  } finally {
    isLoading.value = false;
  }
}

onMounted(() => {
  initMap();
  loadStationsFromBQ();
});

onBeforeUnmount(() => {
  if (mapInstance) {
    mapInstance.remove();
    mapInstance = null;
  }
});

function parseCoordinate(input) {
  if (!input || typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  const decMatch = trimmed.match(
    /^\s*([+-]?\d+(?:\.\d+)?)\s*[,，\s]\s*([+-]?\d+(?:\.\d+)?)\s*$/
  );
  if (decMatch) {
    const lat = parseFloat(decMatch[1]);
    const lng = parseFloat(decMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  const ddmMatch = trimmed.match(
    /([NSns])?\s*(\d{1,3})[\s°]+(\d{1,2}(?:\.\d+)?)\s*['′]?\s*([NSns])?\s*[,，/;\s]+\s*([EWew])?\s*(\d{1,3})[\s°]+(\d{1,2}(?:\.\d+)?)\s*['′]?\s*([EWew])?/
  );
  if (ddmMatch) {
    const latHemi = (ddmMatch[1] || ddmMatch[4] || "N").toUpperCase();
    const latDeg = parseFloat(ddmMatch[2]);
    const latMin = parseFloat(ddmMatch[3]);

    const lngHemi = (ddmMatch[5] || ddmMatch[8] || "E").toUpperCase();
    const lngDeg = parseFloat(ddmMatch[6]);
    const lngMin = parseFloat(ddmMatch[7]);

    let lat = latDeg + latMin / 60;
    let lng = lngDeg + lngMin / 60;
    if (latHemi === "S") lat = -lat;
    if (lngHemi === "W") lng = -lng;

    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  return null;
}

function isValidLatLng(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

function calcDistanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistance(meters) {
  if (!Number.isFinite(meters)) return "-";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

// 僅回傳距離 <= 50 公尺的最近場站（最多 3 站）
function findNearestStations(lat, lng, topN = 3, maxDist = MAX_STATION_DISTANCE_M) {
  return stations.value
    .map((st) => ({
      ...st,
      distanceMeters: calcDistanceMeters(lat, lng, st.lat, st.lng),
    }))
    .filter((st) => st.distanceMeters <= maxDist)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, topN);
}

// 將 OSM 回傳的 address 物件組合成：郵遞區號 縣市 區域 里 地點 詳細內容
function formatTaiwanAddress(json) {
  const a = json?.address;
  if (!a) return json?.display_name || "查無地址";

  const postcode = a.postcode || "";
  const city = a.city || a.county || a.state || "";
  const district = a.suburb || a.city_district || a.town || a.district || "";
  const village = a.neighbourhood || a.village || a.quarter || a.hamlet || "";

  // 地點 / 路名 / 門牌
  const placeName = json.name && json.name !== city && json.name !== district && json.name !== village && json.name !== a.road
    ? json.name
    : "";
  const road = a.road || a.pedestrian || a.footway || a.path || "";
  const houseNumber = a.house_number ? `${a.house_number}` : "";

  const parts = [
    postcode,
    city,
    district,
    village,
    road + houseNumber,
    placeName,
  ].filter(Boolean);

  // 去重（避免地點與前面重複）
  const uniqueParts = parts.filter((item, idx) => parts.indexOf(item) === idx);
  return uniqueParts.length > 0 ? uniqueParts.join(" ") : (json.display_name || "查無地址");
}

async function reverseGeocodeOSM(lat, lng) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&accept-language=zh-TW&addressdetails=1`;
    const resp = await fetch(url, {
      headers: { Accept: "application/json" },
    });
    if (!resp.ok) {
      return { address: "查無地址", addressLat: null, addressLng: null, distanceMeters: null };
    }
    const json = await resp.json();
    const address = formatTaiwanAddress(json);
    const addrLat = Number(json.lat);
    const addrLng = Number(json.lon);
    const hasCoords = Number.isFinite(addrLat) && Number.isFinite(addrLng);
    const distanceMeters = hasCoords
      ? Math.round(calcDistanceMeters(lat, lng, addrLat, addrLng))
      : null;

    return {
      address,
      addressLat: hasCoords ? addrLat : null,
      addressLng: hasCoords ? addrLng : null,
      distanceMeters,
    };
  } catch {
    return { address: "查無地址", addressLat: null, addressLng: null, distanceMeters: null };
  }
}

function lonLatToTile(lat, lng, zoom) {
  const latRad = (lat * Math.PI) / 180;
  const n = 2 ** zoom;
  const x = ((lng + 180) / 360) * n;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

function loadImageWithTimeout(src, timeoutMs = 4000) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => {
      img.src = "";
      resolve(null);
    }, timeoutMs);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

async function fetchStaticMapBase64(lat, lng, nearest = []) {
  try {
    const zoom = 16;
    const width = 360;
    const height = 220;
    const tileSize = 256;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#eef2f5";
    ctx.fillRect(0, 0, width, height);

    const center = lonLatToTile(lat, lng, zoom);
    const centerPxX = center.x * tileSize;
    const centerPxY = center.y * tileSize;

    const minTileX = Math.floor((centerPxX - width / 2) / tileSize);
    const maxTileX = Math.floor((centerPxX + width / 2) / tileSize);
    const minTileY = Math.floor((centerPxY - height / 2) / tileSize);
    const maxTileY = Math.floor((centerPxY + height / 2) / tileSize);

    const tasks = [];
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        const sub = ["a", "b", "c"][Math.abs(tx + ty) % 3];
        const url = `https://${sub}.tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`;
        const dx = Math.round(tx * tileSize - (centerPxX - width / 2));
        const dy = Math.round(ty * tileSize - (centerPxY - height / 2));
        tasks.push(
          loadImageWithTimeout(url).then((img) => {
            if (img) ctx.drawImage(img, dx, dy, tileSize, tileSize);
          })
        );
      }
    }
    await Promise.all(tasks);

    const toCanvasXY = (pLat, pLng) => {
      const p = lonLatToTile(pLat, pLng, zoom);
      return {
        x: p.x * tileSize - (centerPxX - width / 2),
        y: p.y * tileSize - (centerPxY - height / 2),
      };
    };

    const drawPin = (pLat, pLng, label, color) => {
      const { x, y } = toCanvasXY(pLat, pLng);
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x, y + 0.5);
    };

    nearest.slice(0, 3).forEach((st, idx) => {
      if (Number.isFinite(st.lat) && Number.isFinite(st.lng)) {
        drawPin(st.lat, st.lng, String(idx + 1), idx === 0 ? "#198754" : "#0d6efd");
      }
    });
    drawPin(lat, lng, "車", "#dc3545");

    const dataUrl = canvas.toDataURL("image/png");
    return dataUrl.includes(",") ? dataUrl.split(",")[1] : null;
  } catch (err) {
    console.warn("地圖快照產生失敗:", err);
    return null;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function handleSingleSearch() {
  const parsed = parseCoordinate(gpsText.value);
  if (!parsed) {
    return showError("無效座標");
  }

  isLoading.value = true;
  try {
    const nearest = findNearestStations(parsed.lat, parsed.lng, 3);
    const geo = await reverseGeocodeOSM(parsed.lat, parsed.lng);

    const resultObj = {
      raw: gpsText.value.trim(),
      lat: parsed.lat,
      lng: parsed.lng,
      address: geo.address,
      addressLat: geo.addressLat,
      addressLng: geo.addressLng,
      addressDistanceMeters: geo.distanceMeters,
      nearest,
    };

    singleResult.value = resultObj;
    renderMapResult(resultObj);
  } finally {
    isLoading.value = false;
  }
}

function handleClear() {
  gpsText.value = "";
  singleResult.value = null;
  batchResults.value = [];
  if (markerLayer) markerLayer.clearLayers();
  stationMarkerMap.clear();
}

function cancelBatch() {
  batchProgress.value.cancelled = true;
}


async function handleBatchFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const wb = XLSX.read(e.target.result, { type: "array" });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json(firstSheet, {
        header: 1,
        blankrows: false,
      });

      const items = [];
      rawRows.forEach((row, idx) => {
        const carNo = row?.[0] != null ? String(row[0]).trim() : "";
        const coordRaw = row?.[1] != null ? String(row[1]).trim() : "";

        if (idx === 0 && (carNo.includes("車號") || coordRaw.includes("座標"))) {
          return;
        }
        if (!carNo && !coordRaw) return;
        items.push({ carNo, coordRaw });
      });

      if (items.length === 0) {
        return showError("檔案中找不到有效資料，請確認 A 欄為遺失車號、B 欄為座標");
      }

      batchProgress.value = {
        active: true,
        current: 0,
        total: items.length,
        detail: "",
        cancelled: false,
      };
      batchResults.value = [];

      const results = [];

      for (let i = 0; i < items.length; i++) {
        if (batchProgress.value.cancelled) break;
        const { carNo, coordRaw } = items[i];
        batchProgress.value.current = i + 1;
        batchProgress.value.detail = carNo ? `${carNo} / ${coordRaw}` : coordRaw;

        const parsed = parseCoordinate(coordRaw);
        if (!parsed) {
          results.push({
            valid: false,
            carNo,
            rawGps: coordRaw,
            lat: null,
            lng: null,
            address: "查無地址",
            addressLat: null,
            addressLng: null,
            addressDistanceMeters: null,
            nearest: [],
          });
          continue;
        }

        const nearest = findNearestStations(parsed.lat, parsed.lng, 3);
        const geo = await reverseGeocodeOSM(parsed.lat, parsed.lng);
        if (i < items.length - 1) {
          await sleep(1100);
        }

        results.push({
          valid: true,
          carNo,
          rawGps: coordRaw,
          lat: parsed.lat,
          lng: parsed.lng,
          address: geo.address,
          addressLat: geo.addressLat,
          addressLng: geo.addressLng,
          addressDistanceMeters: geo.distanceMeters,
          nearest,
        });
      }

      batchResults.value = results;
      batchProgress.value.active = false;

      const firstValid = results.find((r) => r.valid);
      if (firstValid) {
        previewBatchRowOnMap(firstValid);
      }
    } catch (err) {
      batchProgress.value.active = false;
      console.error(err);
      showError("批次檔案解析失敗");
    } finally {
      if (batchFileRef.value) batchFileRef.value.value = "";
    }
  };
  reader.readAsArrayBuffer(file);
}

async function exportBatchExcel() {
  if (batchResults.value.length === 0) return;

  try {
    isLoading.value = true;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Sheet1");

    sheet.columns = [
      { header: "車號", key: "carNo", width: 12 },
      { header: "原始輸入GPS", key: "rawGps", width: 26 },
      { header: "地址", key: "address", width: 38 },
      { header: "與地址距離（公尺）", key: "addrDist", width: 18 },
      { header: "場站1代號", key: "st1No", width: 14 },
      { header: "最近的場站1", key: "st1Name", width: 22 },
      { header: "與場站1距離（公尺）", key: "st1Dist", width: 18 },
      { header: "場站2代號", key: "st2No", width: 14 },
      { header: "最近的場站2", key: "st2Name", width: 22 },
      { header: "與場站2距離（公尺）", key: "st2Dist", width: 18 },
      { header: "場站3代號", key: "st3No", width: 14 },
      { header: "最近的場站3", key: "st3Name", width: 22 },
      { header: "與場站3距離（公尺）", key: "st3Dist", width: 18 },
      { header: "地圖快照", key: "snapshot", width: 30 },
      { header: "地圖連結", key: "mapUrl", width: 18 },
    ];

    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).alignment = { vertical: "middle", horizontal: "center" };
    sheet.getRow(1).height = 24;

    for (let i = 0; i < batchResults.value.length; i++) {
      const item = batchResults.value[i];
      if (!item.valid) {
        sheet.addRow({
          carNo: item.carNo,
          rawGps: item.rawGps,
          address: "查無地址",
          addrDist: "",
          st1No: "",
          st1Name: "",
          st1Dist: "",
          st2No: "",
          st2Name: "",
          st2Dist: "",
          st3No: "",
          st3Name: "",
          st3Dist: "",
          snapshot: "無效座標",
          mapUrl: "",
        });
        continue;
      }

      const [st1, st2, st3] = item.nearest;
      const mapLink = `https://www.google.com/maps?q=${item.lat},${item.lng}`;

      const row = sheet.addRow({
        carNo: item.carNo,
        rawGps: item.rawGps,
        address: item.address,
        addrDist: item.addressDistanceMeters !== null ? item.addressDistanceMeters : "",
        st1No: st1 ? st1.station_no : "",
        st1Name: st1 ? st1.station_name : "",
        st1Dist: st1 ? Math.round(st1.distanceMeters) : "",
        st2No: st2 ? st2.station_no : "",
        st2Name: st2 ? st2.station_name : "",
        st2Dist: st2 ? Math.round(st2.distanceMeters) : "",
        st3No: st3 ? st3.station_no : "",
        st3Name: st3 ? st3.station_name : "",
        st3Dist: st3 ? Math.round(st3.distanceMeters) : "",
        snapshot: "",
        mapUrl: { text: "開啟 Google 地圖", hyperlink: mapLink },
      });

      row.alignment = { vertical: "middle", wrapText: true };

      const imgBase64 = await fetchStaticMapBase64(item.lat, item.lng, item.nearest);
      if (imgBase64) {
        const rowNumber = row.number;
        row.height = 105;
        const imageId = workbook.addImage({
          base64: imgBase64,
          extension: "png",
        });
        // 地圖快照位於 N 欄（index 13）
        sheet.addImage(imageId, {
          tl: { col: 13, row: rowNumber - 1 },
          ext: { width: 210, height: 130 },
        });
      } else {
        row.getCell("snapshot").value = "快照載入失敗（請點連結）";
      }
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `遺失車查站結果_${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error("匯出 Excel 失敗:", err);
    showError("匯出 Excel 失敗");
  } finally {
    isLoading.value = false;
  }
}
</script>

<style scoped>
.font-monospace {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.locator-map {
  width: 100%;
  height: 700px;
  z-index: 0;
}

.station-item {
  cursor: pointer;
}

.legend-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 4px;
}

.batch-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>