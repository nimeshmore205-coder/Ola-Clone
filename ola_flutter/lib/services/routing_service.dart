import 'dart:convert';
import 'package:latlong2/latlong.dart';
import 'package:http/http.dart' as http;

/// Fetches road-wise route coordinates between two points using the free OSRM API.
/// Returns a list of LatLng coordinates for a Polyline, plus distance and duration.
class RouteResult {
  final List<LatLng> coordinates;
  final double distance; // in meters
  final double duration; // in seconds

  RouteResult({
    required this.coordinates,
    required this.distance,
    required this.duration,
  });
}

Future<RouteResult?> getRouteCoordinates(LatLng start, LatLng end) async {
  try {
    // OSRM expects coordinates in longitude,latitude format
    final startStr = '${start.longitude},${start.latitude}';
    final endStr = '${end.longitude},${end.latitude}';

    final url = Uri.parse(
        'http://router.project-osrm.org/route/v1/driving/$startStr;$endStr?overview=full&geometries=geojson');

    final response = await http.get(url);
    final data = jsonDecode(response.body);

    if (data['code'] == 'Ok' &&
        data['routes'] != null &&
        (data['routes'] as List).isNotEmpty) {
      final route = data['routes'][0];
      final coords = (route['geometry']['coordinates'] as List)
          .map((coord) => LatLng(
                (coord[1] as num).toDouble(),
                (coord[0] as num).toDouble(),
              ))
          .toList();

      return RouteResult(
        coordinates: coords,
        distance: (route['distance'] as num).toDouble(),
        duration: (route['duration'] as num).toDouble(),
      );
    } else {
      // ignore: avoid_print
      print('OSRM returned no routes: $data');
      return null;
    }
  } catch (error) {
    // ignore: avoid_print
    print('Error fetching route from OSRM: $error');
    return null;
  }
}
