// ============================================
//   CORE/WEATHER-SERVICE.JS
//   Lấy thời tiết từ wttr.in (miễn phí, không cần API key)
//   !weather Hà Nội
// ============================================

const axios = require('axios');
const logger = require('./logger');

// Map tên thành phố phổ biến Việt Nam sang tên wttr hiểu được
const CITY_MAP = {
  'hà nội': 'Hanoi', 'ha noi': 'Hanoi', 'hn': 'Hanoi',
  'hồ chí minh': 'Ho Chi Minh City', 'hcm': 'Ho Chi Minh City', 'sài gòn': 'Ho Chi Minh City', 'saigon': 'Ho Chi Minh City',
  'đà nẵng': 'Da Nang', 'da nang': 'Da Nang',
  'cần thơ': 'Can Tho', 'can tho': 'Can Tho',
  'hải phòng': 'Hai Phong', 'hai phong': 'Hai Phong',
  'huế': 'Hue', 'hue': 'Hue',
  'nha trang': 'Nha Trang',
  'đà lạt': 'Da Lat', 'da lat': 'Da Lat',
  'vũng tàu': 'Vung Tau', 'vung tau': 'Vung Tau',
  'quy nhơn': 'Quy Nhon',
};

async function getWeather(cityInput) {
  if (!cityInput || cityInput.trim() === '') {
    return '❌ Dùng: !weather [tên thành phố]\nVí dụ: !weather Hà Nội';
  }

  const normalized = cityInput.toLowerCase().trim();
  const city = CITY_MAP[normalized] || cityInput.trim();

  try {
    // Sử dụng wttr.in API với format JSON
    const encodedCity = encodeURIComponent(city);
    const res = await axios.get(`https://wttr.in/${encodedCity}?format=j1`, { timeout: 8000 });
    const data = res.data;

    const current = data.current_condition[0];
    const area = data.nearest_area[0];
    const areaName = area.areaName[0].value;
    const country = area.country[0].value;

    const tempC = current.temp_C;
    const feelsLike = current.FeelsLikeC;
    const humidity = current.humidity;
    const desc = current.lang_vi?.[0]?.value || current.weatherDesc[0].value;
    const windKmph = current.windspeedKmph;
    const uvIndex = current.uvIndex;

    // Emoji thời tiết
    const weatherCode = parseInt(current.weatherCode);
    let emoji = '🌤️';
    if (weatherCode === 113) emoji = '☀️';
    else if (weatherCode <= 119) emoji = '⛅';
    else if (weatherCode <= 122) emoji = '☁️';
    else if (weatherCode <= 200) emoji = '🌫️';
    else if (weatherCode <= 299) emoji = '⛈️';
    else if (weatherCode <= 399) emoji = '🌧️';
    else if (weatherCode <= 499) emoji = '🌨️';
    else if (weatherCode <= 699) emoji = '❄️';
    else emoji = '🌬️';

    return (
      `${emoji} *Thời tiết tại ${areaName}, ${country}*\n\n` +
      `🌡️ Nhiệt độ: ${tempC}°C (cảm giác ${feelsLike}°C)\n` +
      `☁️ Trời: ${desc}\n` +
      `💧 Độ ẩm: ${humidity}%\n` +
      `💨 Gió: ${windKmph} km/h\n` +
      `☀️ UV Index: ${uvIndex}\n\n` +
      `📍 Nguồn: wttr.in`
    );
  } catch (e) {
    logger.warn('[Weather] Lỗi lấy thời tiết: ' + e.message);
    return `❌ Không lấy được thời tiết cho "${cityInput}" lúc này.\nThử lại sau hoặc nhập tên tiếng Anh nhé!`;
  }
}

module.exports = { getWeather };
