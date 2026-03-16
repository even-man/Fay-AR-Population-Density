const FAY_LON = 36.0619;
const FAY_LAT = -94.1580;
const DEFAULT_ZOOM = 13;
const MAX_ZOOM = 19;

// 
// Objects
// 

var markerLat = 0;
var markerLng = 0;
var markerRadius = 400;
var isLoading = false;

var map = L.map('map').setView([FAY_LON, FAY_LAT], DEFAULT_ZOOM);
var userMarkers = L.layerGroup().addTo(map);
var popFeatures = L.layerGroup().addTo(map);
var rzbtFeatures = L.layerGroup().addTo(map);

var btnResetZoom = document.getElementById("btn-reset-zoom");
var btnResetMarkers = document.getElementById("btn-reset-markers");
var inputMarkerRadius = document.getElementById("input-marker-radius");
var inputRzbt = document.getElementById("input-rzbt");


//
// Event Listeners
//
btnResetZoom.addEventListener("click", resetZoom);
btnResetMarkers.addEventListener("click", reset);
inputRzbt.addEventListener("click", toggleBtnRzbt);

document.addEventListener("DOMContentLoaded", initMap);

map.on("click", clickMap);


//
// Functions
//

function setLoading(loading) {
	isLoading = loading;
	btnResetZoom.disabled = loading;
	btnResetMarkers.disabled = loading;
	inputRzbt.disabled = loading;
	map.getContainer().style.cursor = loading ? "wait" : "";
}

async function initMap() {
	setLoading(true);
	L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    	maxZoom: MAX_ZOOM,
    	attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
	}).addTo(map);

	L.esri.dynamicMapLayer({
        url: 'https://maps.fayetteville-ar.gov/server/rest/services/City_Limits/MapServer',
        opacity: 0.5
    }).addTo(map);

	getBusStops();

    setLoading(false);
}

function resetZoom() {
	if (isLoading) return;
	if (map !== undefined) {
		map.setView([FAY_LON, FAY_LAT], DEFAULT_ZOOM);
	} else {
	}
}

function reset() {
	if (isLoading) return;
	clearMarkers();
	resetState();
}

function clickMap(e) {
	if (isLoading) return;

	clearMarkers();

	markerLat = e.latlng.lat;
	markerLng = e.latlng.lng;
	let radius = getUserRadius();
	if (radius == null) {
		window.alert("Radius must be between 100 and 1600 meters")
		return;
	} else {
		markerRadius = radius;
	}

	var marker = L.marker(e.latlng)
	var circle = L.circle(e.latlng, {
		color: "#568203",
		fillOpacity: 0.3,
		radius: markerRadius
	})

	marker.addEventListener("click", (marker_e) => {
		if (isLoading) return;
		marker_e.target.remove();
		circle.remove();
		resetState();
		clearMarkers();
	})
	circle.addEventListener("click", (circle_e) => {
		if (isLoading) return;
		circle_e.target.remove();
		marker.remove();
	})

	marker.addTo(userMarkers);
	circle.addTo(userMarkers);
	
	let markerLatEle = document.getElementById("marker-lat");
	let markerLngEle = document.getElementById("marker-lng");
	let populationForZoneEle = document.getElementById("pop-zone");

	setLoading(true);
	loadPopulation().then(totalPop => {
		markerLatEle.innerText = "Lat: " + markerLat.toFixed(4);
		markerLngEle.innerText = "Lng: " + markerLng.toFixed(4);
		populationForZoneEle.innerText = "Estimated Zone Pop: " + totalPop;
	}).finally(() => {
		setLoading(false);
	});
}

function toggleBtnRzbt(e) {
	if (e.target.checked) {
		getBusStops();
	} else {
		clearBusStops();
	}
}

function clearMarkers() {
	userMarkers.clearLayers();
	popFeatures.clearLayers();
}

function resetState() {
	markerLat = 0;
	markerLng = 0;
	markerRadius = 400;
	let markerLatEle = document.getElementById("marker-lat");
	let markerLngEle = document.getElementById("marker-lng");
	let populationForZoneEle = document.getElementById("pop-zone");
	let markerRadiusInput = document.getElementById("input-marker-radius")
	markerLatEle.innerText = "Lat: " + markerLat.toFixed(4);
	markerLngEle.innerText = "Lng: " + markerLng.toFixed(4);
	populationForZoneEle.innerText = "Estimated Zone Pop: 0";
	markerRadiusInput.value = markerRadius;

}

function loadPopulation() {
	let totalPop = 0;
	let lat = markerLat.toFixed(4);
	let lng = markerLng.toFixed(4);
	
	let radius = getUserRadius();
	if (radius == null) {
		return;
	}

	let url = `https://maps.fayetteville-ar.gov/server/rest/services/Addresses_and_Zip_Codes/MapServer/2/query?f=json&geometry=${lng},${lat}&geometryType=esriGeometryPoint&inSR=4326&outSR=4326&spatialRel=esriSpatialRelIntersects&distance=${radius}&units=esriSRUnit_Meter&returnGeometry=true&outFields=*`;

	return fetch(url)
			.then(function (resp) {
				if (!resp.ok) {
					throw new Error(`HTTP error! Status: ${resp.status}`);
				}
				return resp.json();
			})
			.then(function (data) {
				let features = data.features;
				return loadFeaturesToMap(features);
			})
			.catch(function (err) {
				console.error(err);
				return 0;
			});
}

function loadFeaturesToMap(features) {
	let totalPopulation = 0;
	popFeatures.clearLayers();
	for (let i = 0; i < features.length; i++) {
		let featureEstPop = features[i].attributes.EST_POP
		if (featureEstPop != 0) {
			totalPopulation += featureEstPop;
			let circle = L.circleMarker([features[i].geometry.y, 
										 features[i].geometry.x], {
											radius: featureEstPop > 3 ? 6 : 3,
											fillColor: "#CC5500",
											color: "#CC5500",
											weight: 1,
											opacity: 1,
											fillOpacity: .75
										});
			circle.bindTooltip("Pop: " + featureEstPop.toFixed(1));

			circle.addTo(popFeatures);
		}
	}
	return totalPopulation.toFixed(0);
}

function getUserRadius() {
	let radius = null;
	let markerRadiusEle = document.getElementById("input-marker-radius");
	if (markerRadiusEle.checkValidity()) {
		radius = markerRadiusEle.value
	} else {
		radius = null;
		console.error("error in input");
	}
	return radius;
}

function getBusStops() {
	setLoading(true);

	let endPoint = "https://maps.fayetteville-ar.gov/server/rest/services/Transit/MapServer/4/query?f=json&where=1=1&outFields=*&returnGeometry=true&outSR=4326";

	fetch(endPoint)
			.then(function (resp) {
				if (!resp.ok) {
					throw new Error(`HTTP error! Status: ${resp.status}`);
				}
				return resp.json();
			})
			.then(function (data) {
				let features = data.features;
				loadBusStopFeatures(features);
			})
			.catch(function (err) {
				console.error(err);
			}).finally(() => {
				setLoading(false);
			});
}

function loadBusStopFeatures(features) {
	let color = "red";
	for (let i = 0; i < features.length; i++) {
		let circle = L.circleMarker([features[i].geometry.y, 
									 features[i].geometry.x], {
										radius: 8,
										fillColor: color,
										color: color,
										weight: 1,
										opacity: 1,
										fillOpacity: .75
										});
		circle.bindTooltip(features[i].attributes.stop_name);

		circle.addTo(rzbtFeatures);
	}

}

function clearBusStops() {
	rzbtFeatures.clearLayers();
}