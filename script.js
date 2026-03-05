
const weatherIcons = {
  clear: "https://cdn-icons-png.flaticon.com/512/869/869869.png",
  sunny: "https://cdn-icons-png.flaticon.com/512/3222/3222801.png",
  cloudy: "https://cdn-icons-png.flaticon.com/512/414/414825.png",
  rain: "https://cdn-icons-png.flaticon.com/512/1163/1163624.png",
  drizzle: "https://cdn-icons-png.flaticon.com/512/3075/3075858.png",
  snow: "https://cdn-icons-png.flaticon.com/512/2315/2315309.png",
  storm: "https://cdn-icons-png.flaticon.com/512/1779/1779940.png",
  default: "https://cdn-icons-png.flaticon.com/512/1163/1163661.png",
};


function codeToCondition(code) {
  if ([0].includes(code)) return "clear";
  if ([1, 2].includes(code)) return "sunny";
  if ([3].includes(code)) return "cloudy";
  if ([45, 48].includes(code)) return "foggy";
  if ([51, 53, 55, 56, 57].includes(code)) return "drizzle";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "rain";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
  if ([95, 96, 99].includes(code)) return "storm";
  return "clear"; // fallback
}


function updateBackground(condition) {
  document.body.className = "";
  if (condition.includes("clear") || condition.includes("sunny"))
    document.body.classList.add("sunny");
  else if (condition.includes("cloud")) document.body.classList.add("cloudy");
  else if (condition.includes("rain") || condition.includes("drizzle"))
    document.body.classList.add("rainy");
  else if (condition.includes("snow")) document.body.classList.add("snowy");
  else if (condition.includes("storm")) document.body.classList.add("stormy");
  else document.body.classList.add("clear");
}


async function getWeather(latitude, longitude, name, country, admin1) {
  try {
    if (!latitude || !longitude) throw new Error("Invalid coordinates");

    const weatherResponse = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`
    );
    if (!weatherResponse.ok) throw new Error("Weather API error");

    const weatherData = await weatherResponse.json();
    const { temperature, weathercode } = weatherData.current_weather;
    const condition = codeToCondition(weathercode);

    
    let localTime = new Date().toLocaleString(); // fallback
    try {
      const tzRes = await fetch(
        `https://api.open-meteo.com/v1/timezone?latitude=${latitude}&longitude=${longitude}`
      );
      const tzData = await tzRes.json();
      if (tzData?.timezone) {
        const worldTimeRes = await fetch(
          `https://worldtimeapi.org/api/timezone/${tzData.timezone}`
        );
        const worldTimeData = await worldTimeRes.json();
        localTime = new Date(worldTimeData.datetime).toLocaleString();
      }
    } catch (err) {
      console.warn("⚠ Timezone fetch failed, using system time.");
    }

    const results = document.getElementById("weatherResult");
    results.innerHTML = `
      <div class="city-info">
        <h2>${name}</h2>
        <p>${admin1 ? admin1 + ", " : ""}${country}</p>
      </div>
      <div class="temperature">
        <img src="${weatherIcons[condition] || weatherIcons.default}" alt="${condition}">
        ${temperature}°C
      </div>
      <div class="condition">${condition.toUpperCase()}</div>
      <div class="time">Local Time: <strong>${localTime}</strong></div>
    `;

    updateBackground(condition);
  } catch (err) {
    console.error("❌ Weather fetch failed:", err);
    const results = document.getElementById("weatherResult");
    results.innerHTML = `
      <p class="placeholder-text">
        ❌ Unable to fetch weather data.<br>
        Please check your connection or try again.
      </p>
    `;
  }
}


const cityInput = document.getElementById("cityInput");
const suggestionsDiv = document.getElementById("suggestions");
let typingTimer;

cityInput.addEventListener("input", () => {
  clearTimeout(typingTimer);
  const query = cityInput.value.trim();
  if (query.length < 2) {
    suggestionsDiv.innerHTML = "";
    return;
  }
  typingTimer = setTimeout(() => fetchCitySuggestions(query), 400);
});

async function fetchCitySuggestions(query) {
  try {
    const response = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${query}&count=5`
    );
    const data = await response.json();
    suggestionsDiv.innerHTML = "";

    if (!data.results || data.results.length === 0) {
      suggestionsDiv.innerHTML = `<div class="no-results">No results found</div>`;
      return;
    }

    data.results.forEach((city) => {
      const item = document.createElement("div");
      item.classList.add("suggestion-item");
      item.textContent = `${city.name}${city.admin1 ? ", " + city.admin1 : ""}, ${city.country}`;
      item.addEventListener("click", () => {
        cityInput.value = city.name;
        suggestionsDiv.innerHTML = "";
        getWeather(city.latitude, city.longitude, city.name, city.country, city.admin1);
      });
      suggestionsDiv.appendChild(item);
    });
  } catch (error) {
    console.error("❌ Geocoding fetch failed:", error);
  }
}

document.getElementById("locationBtn").addEventListener("click", () => {
  const results = document.getElementById("weatherResult");

  if (!navigator.geolocation) {
    results.innerHTML = `<p class="placeholder-text">❌ Geolocation not supported by your browser.<br>
    Please enter your city manually.</p>`;
    return;
  }

  results.innerHTML = `<p class="placeholder-text">📡 Getting your location...</p>`;

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      try {
        const { latitude, longitude } = position.coords;

        const geoResponse = await fetch(
          `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${latitude}&longitude=${longitude}&language=en&count=1`
        );
        if (!geoResponse.ok) throw new Error("Reverse geocoding failed");

        const geoData = await geoResponse.json();
        const location = geoData.results && geoData.results[0];

        if (!location || !location.name) {
          results.innerHTML = `
            <p class="placeholder-text">
              ⚠ Couldn't determine your exact location.<br>
              Please enter your nearest city manually below.
            </p>
          `;
          document.getElementById("cityInput").focus();
          return;
        }

        const { name, country, admin1 } = location;
        await getWeather(latitude, longitude, name, country, admin1);
      } catch (err) {
        console.error("❌ Location fetch failed:", err);
        results.innerHTML = `
          <p class="placeholder-text">
            ❌ Unable to fetch location data.<br>
            Please enter your nearest city manually.
          </p>
        `;
        document.getElementById("cityInput").focus();
      }
    },
    (error) => {
      let message = "Unable to access your location.";
      if (error.code === error.PERMISSION_DENIED)
        message = "📵 Location access denied. Please enter your city manually.";
      else if (error.code === error.POSITION_UNAVAILABLE)
        message = "📍 Location unavailable. Please enter your city manually.";
      else if (error.code === error.TIMEOUT)
        message = "⏳ Location request timed out. Please enter your city manually.";

      document.getElementById("weatherResult").innerHTML = `
        <p class="placeholder-text">${message}</p>
      `;
    }
  );
});
