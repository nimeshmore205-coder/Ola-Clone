// routingService.js

/**
 * Fetches the road-wise route coordinates between two points using the free OSRM API.
 * Returns an array of coordinate objects { latitude, longitude } for a Polyline.
 */
export const getRouteCoordinates = async (startLoc, endLoc) => {
  if (!startLoc || !endLoc) return null;

  try {
    // OSRM expects coordinates in longitude,latitude format
    const startStr = `${startLoc.longitude},${startLoc.latitude}`;
    const endStr = `${endLoc.longitude},${endLoc.latitude}`;

    const url = `http://router.project-osrm.org/route/v1/driving/${startStr};${endStr}?overview=full&geometries=geojson`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.code === "Ok" && data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      const coordinates = route.geometry.coordinates.map((coord) => ({
        latitude: coord[1],
        longitude: coord[0],
      }));
      return {
        coordinates,
        distance: route.distance, // in meters
        duration: route.duration, // in seconds
      };
    } else {
      console.warn("OSRM returned no routes:", data);
      return null;
    }
  } catch (error) {
    console.error("Error fetching route from OSRM:", error);
    return null;
  }
};
