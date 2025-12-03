const INTERVAL_MS = 500;
const INTERVAL_SEC = INTERVAL_MS / 1000;
const AVG_WIND = 8.0;

let windMode = "auto";
let windSpeed = AVG_WIND;
let batteryLevel = 60;
let totalLoadKW = 0;

function calculatePowerFromWind(v) {
  const cutIn = 3;
  const rated = 12;
  const cutOut = 25;
  const ratedPower = 80;

  if (v < cutIn || v > cutOut) return 0;

  const limitedV = Math.min(v, rated);
  const norm = (limitedV - cutIn) / (rated - cutIn);
  const p = ratedPower * Math.pow(norm, 3);
  return Math.round(p);
}

function updateAutoWindSpeed() {
  const randomStep = Math.random() * 0.3 - 0.15;
  const meanReversion = (AVG_WIND - windSpeed) * 0.02;
  windSpeed += randomStep + meanReversion;

  if (windSpeed < 0) windSpeed = 0;
  if (windSpeed > 25) windSpeed = 25;
}

const ctx = document.getElementById("powerChart").getContext("2d");

const powerChart = new Chart(ctx, {
  type: "line",
  data: {
    labels: [],
    datasets: [
      {
        label: "Generuojama galia (kW)",
        data: [],
        borderWidth: 2,
        fill: false,
        tension: 0.25,
        borderColor: "rgba(34, 197, 94, 1)",
        pointRadius: 0
      },
      {
        label: "Suvartojama galia (kW)",
        data: [],
        borderWidth: 2,
        fill: false,
        tension: 0.25,
        borderColor: "rgba(59, 130, 246, 1)",
        borderDash: [6, 4],
        pointRadius: 0
      }
    ]
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    scales: {
      x: {
        title: {
          display: true,
          text: "Laikas"
        }
      },
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: "kW"
        }
      }
    },
    plugins: {
      legend: {
        labels: {
          boxWidth: 12
        }
      }
    }
  }
});

function recalculateLoad() {
  const toggles = document.querySelectorAll(".device-toggle");
  let totalDevices = 0;
  toggles.forEach((t) => {
    if (t.checked) totalDevices += Number(t.dataset.power);
  });

  const extraSlider = document.getElementById("extra-load-slider");
  const extraLoad = parseFloat(extraSlider.value);
  document.getElementById("extra-load-value").textContent =
    extraLoad.toFixed(1) + " kW";

  totalLoadKW = totalDevices + extraLoad;
  document.getElementById("total-load").textContent =
    totalLoadKW.toFixed(2) + " kW";
}

function updateValues() {
  const slider = document.getElementById("wind-slider");
  const sliderLabel = document.getElementById("wind-slider-value");

  if (windMode === "auto") {
    updateAutoWindSpeed();
    slider.value = windSpeed.toFixed(1);
  } else {
    windSpeed = parseFloat(slider.value);
  }

  sliderLabel.textContent = windSpeed.toFixed(1) + " m/s";
  document.getElementById("wind-speed").textContent =
    windSpeed.toFixed(1) + " m/s";

  const power = calculatePowerFromWind(windSpeed);
  const netPower = power - totalLoadKW;

  document.getElementById("net-power").textContent =
    netPower.toFixed(2) + " kW";

  const k = 0.02;
  const deltaPercent = netPower * k * INTERVAL_SEC;
  batteryLevel += deltaPercent;
  if (batteryLevel > 100) batteryLevel = 100;
  if (batteryLevel < 0) batteryLevel = 0;

  const now = new Date();
  const timeStr = now.toLocaleTimeString("lt-LT", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });

  document.getElementById("current-power").textContent = power + " kW";
  document.getElementById("current-time").textContent = timeStr;

  const batteryFill = document.getElementById("battery-fill");
  const batteryLabel = document.getElementById("battery-level");
  batteryFill.style.width = batteryLevel + "%";
  batteryLabel.textContent = batteryLevel.toFixed(0) + "%";

  powerChart.data.labels.push(timeStr);
  powerChart.data.datasets[0].data.push(power);
  powerChart.data.datasets[1].data.push(totalLoadKW);

  const maxPoints = 40;
  if (powerChart.data.labels.length > maxPoints) {
    powerChart.data.labels.shift();
    powerChart.data.datasets[0].data.shift();
    powerChart.data.datasets[1].data.shift();
  }

  powerChart.update();

  if (powerChart.data.labels.length % 10 === 0) {
    console.log("Paskutinis taškas:",
      "P_gen =", powerChart.data.datasets[0].data.at(-1),
      "P_load =", powerChart.data.datasets[1].data.at(-1)
    );
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const modeInputs = document.querySelectorAll('input[name="wind-mode"]');
  const slider = document.getElementById("wind-slider");

  modeInputs.forEach((input) => {
    input.addEventListener("change", () => {
      windMode = input.value;
      slider.disabled = windMode !== "manual";
    });
  });

  slider.addEventListener("input", () => {
    if (windMode === "manual") {
      const value = parseFloat(slider.value);
      document.getElementById("wind-slider-value").textContent =
        value.toFixed(1) + " m/s";
      document.getElementById("wind-speed").textContent =
        value.toFixed(1) + " m/s";
    }
  });

  const deviceToggles = document.querySelectorAll(".device-toggle");
  deviceToggles.forEach((t) => {
    t.addEventListener("change", recalculateLoad);
  });

  const extraSlider = document.getElementById("extra-load-slider");
  extraSlider.addEventListener("input", recalculateLoad);

  recalculateLoad();
  updateValues();
  setInterval(updateValues, INTERVAL_MS);
});