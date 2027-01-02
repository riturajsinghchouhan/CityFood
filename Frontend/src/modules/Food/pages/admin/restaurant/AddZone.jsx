import { useState, useEffect, useRef } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { MapPin, ArrowLeft, Save, X, Shapes, Search, LocateFixed, Undo2, Plus, Trash2 } from "lucide-react"
import { adminAPI } from "@food/api"
import { getGoogleMapsApiKey } from "@food/utils/googleMapsApiKey"
import { Loader } from "@googlemaps/js-api-loader"
import {
  circlesOverlap,
  formatZoneRadius,
  getDistanceMeters,
  getStoredZoneCircles,
  metersToUnit,
  toRadiusMeters,
  unitLabel,
} from "@food/utils/zoneRadius"

const MIN_POINTS = 3
const MAX_POINTS = 10
const DEFAULT_RADIUS = 1

let nextRadiusId = 1
const createRadiusZone = ({ latitude, longitude, radius }) => ({
  id: nextRadiusId++,
  latitude: Number(Number(latitude).toFixed(6)),
  longitude: Number(Number(longitude).toFixed(6)),
  radius: String(radius),
})

const orderPointsRadially = (pts) => {
  const points = pts
    .map((p) => ({
      lat: typeof p.lat === "function" ? p.lat() : p.lat,
      lng: typeof p.lng === "function" ? p.lng() : p.lng,
    }))
    .filter((p) => typeof p.lat === "number" && typeof p.lng === "number")

  if (points.length < 3) return points

  const cx = points.reduce((sum, p) => sum + p.lng, 0) / points.length
  const cy = points.reduce((sum, p) => sum + p.lat, 0) / points.length

  return [...points].sort(
    (a, b) =>
      Math.atan2(a.lat - cy, a.lng - cx) - Math.atan2(b.lat - cy, b.lng - cx),
  )
}

const normalizeCoordinate = (coord) => ({
  latitude: Number(coord?.latitude ?? coord?.lat ?? 0),
  longitude: Number(coord?.longitude ?? coord?.lng ?? 0),
})

export default function AddZone() {
  const navigate = useNavigate()
  const { id } = useParams()
  const isEditMode = !!id && !window.location.pathname.includes("/view/")

  const mapRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const mapClickListenerRef = useRef(null)
  const drawPointsRef = useRef([])
  const isDrawingRef = useRef(false)
  const polygonRef = useRef(null)
  const radiusOverlaysRef = useRef([])
  const pointPopupRef = useRef(null)
  const savedPolygonDrawnRef = useRef(false)
  const mapClickHandlerRef = useRef(null)
  const pathMarkersRef = useRef([])
  const existingZonesPolygonsRef = useRef([])
  const autocompleteInputRef = useRef(null)
  const autocompleteRef = useRef(null)

  const [googleMapsApiKey, setGoogleMapsApiKey] = useState("")
  const [mapLoading, setMapLoading] = useState(true)
  const [loading, setLoading] = useState(false)
  const [isDrawing, setIsDrawing] = useState(false)
  const [existingZones, setExistingZones] = useState([])
  const [locationSearch, setLocationSearch] = useState("")
  const [coordinates, setCoordinates] = useState([])
  const [radiusZones, setRadiusZones] = useState([])
  const [isPlacingRadius, setIsPlacingRadius] = useState(false)
  const [radiusWarning, setRadiusWarning] = useState("")
  const [pointWarning, setPointWarning] = useState("")
  // Bumped to redraw the circles from state after a rejected drag/resize.
  const [radiusRedrawKey, setRadiusRedrawKey] = useState(0)
  const [formData, setFormData] = useState({
    country: "India",
    zoneName: "",
    unit: "kilometer",
    isRadiusEnabled: false,
  })

  // 1-based numbers of the other circles each circle overlaps, keyed by circle id.
  const radiusOverlaps = new Map(
    radiusZones.map((circle) => [
      circle.id,
      radiusZones.flatMap((other, index) =>
        other.id !== circle.id && circlesOverlap(circle, other, formData.unit) ? [index + 1] : [],
      ),
    ]),
  )
  const hasRadiusError =
    formData.isRadiusEnabled &&
    (radiusZones.length === 0 ||
      radiusZones.some(
        (circle) =>
          metersToUnit(toRadiusMeters(circle.radius, formData.unit), formData.unit) <= 0 ||
          radiusOverlaps.get(circle.id).length > 0,
      ))

  useEffect(() => {
    fetchExistingZones()
    loadGoogleMaps()
    if (isEditMode && id) fetchZone()
  }, [id, isEditMode])

  useEffect(() => {
    if (formData.country === "India" && mapInstanceRef.current) {
      mapInstanceRef.current.setCenter({ lat: 20.5937, lng: 78.9629 })
      mapInstanceRef.current.setZoom(5)
    }
  }, [formData.country])

  useEffect(() => {
    let intervalId = null

    const initAutocomplete = () => {
      if (
        mapInstanceRef.current &&
        autocompleteInputRef.current &&
        window.google?.maps?.places &&
        !autocompleteRef.current
      ) {
        const autocomplete = new window.google.maps.places.Autocomplete(
          autocompleteInputRef.current,
          {
            componentRestrictions: { country: "in" },
          },
        )
        autocomplete.addListener("place_changed", () => {
          const place = autocomplete.getPlace()
          if (place.geometry?.location && mapInstanceRef.current) {
            mapInstanceRef.current.setCenter(place.geometry.location)
            mapInstanceRef.current.setZoom(15)
            setLocationSearch(place.formatted_address || place.name || "")
          }
        })
        autocompleteRef.current = autocomplete
        if (intervalId) clearInterval(intervalId)
      }
    }

    if (!mapLoading) {
      initAutocomplete()
      if (!autocompleteRef.current) {
        intervalId = setInterval(initAutocomplete, 500)
      }
    }

    return () => {
      if (intervalId) clearInterval(intervalId)
      if (autocompleteRef.current) {
        if (window.google?.maps?.event) {
          window.google.maps.event.clearInstanceListeners(autocompleteRef.current)
        }
        document.querySelectorAll(".pac-container").forEach((el) => el.remove())
        autocompleteRef.current = null
      }
    }
  }, [mapLoading])

  // Draw the saved polygon once; afterwards the editable polygon updates itself.
  useEffect(() => {
    if (
      !isEditMode ||
      savedPolygonDrawnRef.current ||
      coordinates.length < 3 ||
      !mapInstanceRef.current ||
      !window.google ||
      mapLoading
    ) {
      return
    }
    const timer = setTimeout(() => {
      if (!mapInstanceRef.current || isDrawingRef.current) return
      savedPolygonDrawnRef.current = true
      drawEditablePolygon(window.google, mapInstanceRef.current, coordinates)
    }, 500)
    return () => clearTimeout(timer)
  }, [isEditMode, coordinates.length, mapLoading])

  useEffect(() => {
    drawRadiusZones()
  }, [formData.isRadiusEnabled, formData.unit, radiusZones, radiusRedrawKey, isDrawing, mapLoading])

  // While clicks are being collected, existing shapes must not swallow them.
  useEffect(() => {
    const isCollectingClicks = isDrawing || isPlacingRadius
    mapInstanceRef.current?.setOptions({ draggableCursor: isCollectingClicks ? "crosshair" : null })
    existingZonesPolygonsRef.current.forEach((polygon) => polygon?.setOptions({ clickable: !isCollectingClicks }))
    if (!isDrawing) polygonRef.current?.setOptions({ clickable: !isPlacingRadius })
  }, [isDrawing, isPlacingRadius, existingZones, mapLoading])

  const fetchExistingZones = async () => {
    try {
      const response = await adminAPI.getZones({ limit: 1000 })
      if (response.data?.success && response.data.data?.zones) {
        const zones = isEditMode && id
          ? response.data.data.zones.filter((zone) => zone._id !== id)
          : response.data.data.zones
        setExistingZones(zones)
      }
    } catch (_) {
      setExistingZones([])
    }
  }

  const fetchZone = async () => {
    try {
      setLoading(true)
      const response = await adminAPI.getZoneById(id)
      if (response.data?.success && response.data.data?.zone) {
        const zoneData = response.data.data.zone
        setFormData({
          country: zoneData.country || "India",
          zoneName: zoneData.name || zoneData.zoneName || "",
          unit: zoneData.unit || "kilometer",
          isRadiusEnabled: Boolean(zoneData.isRadiusEnabled),
        })
        setRadiusZones(getStoredZoneCircles(zoneData).map(createRadiusZone))
        if (Array.isArray(zoneData.coordinates) && zoneData.coordinates.length > 0) {
          setCoordinates(zoneData.coordinates)
        }
      }
    } catch (_) {
      alert("Failed to load zone")
      navigate("/admin/food/zone-setup")
    } finally {
      setLoading(false)
    }
  }

  const loadGoogleMaps = async () => {
    try {
      const apiKey = await getGoogleMapsApiKey()
      setGoogleMapsApiKey(apiKey || "loaded")

      let retries = 0
      while (!window.google && retries < 50) {
        await new Promise((resolve) => setTimeout(resolve, 100))
        retries += 1
      }

      if (window.google?.maps) {
        initializeMap(window.google)
        return
      }

      if (apiKey) {
        const loader = new Loader({
          apiKey,
          version: "weekly",
          libraries: ["places", "geometry"],
        })
        const google = await loader.load()
        initializeMap(google)
      } else {
        setMapLoading(false)
      }
    } catch (_) {
      setMapLoading(false)
    }
  }

  const closePointPopup = () => {
    pointPopupRef.current?.close()
    pointPopupRef.current = null
  }

  const openPointPopup = (google, map, position, index, onDelete) => {
    closePointPopup()
    const button = document.createElement("button")
    button.type = "button"
    button.textContent = `Delete point ${index + 1}`
    button.style.cssText =
      "padding:6px 12px;background:#dc2626;color:#fff;border-radius:6px;font-size:13px;font-weight:600;cursor:pointer;"
    button.addEventListener("click", () => {
      closePointPopup()
      onDelete()
    })
    const popup = new google.maps.InfoWindow({
      content: button,
      position,
      pixelOffset: new google.maps.Size(0, -10),
    })
    popup.open(map)
    pointPopupRef.current = popup
  }

  const renderVertexMarkers = (google, map, latLngs) => {
    pathMarkersRef.current.forEach((marker) => marker.setMap(null))
    pathMarkersRef.current = latLngs.map((latLng, index) => {
      const marker = new google.maps.Marker({
        position: latLng,
        map,
        draggable: true,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: "#9333ea",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2,
        },
        zIndex: 1000,
        title: `Point ${index + 1}: drag to move, click to delete`,
      })
      marker.addListener("dragstart", closePointPopup)
      marker.addListener("dragend", (event) => {
        drawPointsRef.current[index] = event.latLng
        renderDrawingPolygon(google, map)
      })
      marker.addListener("click", () => {
        openPointPopup(google, map, marker.getPosition(), index, () => {
          drawPointsRef.current.splice(index, 1)
          renderDrawingPolygon(google, map)
        })
      })
      return marker
    })
  }

  const undoLastPoint = () => {
    if (!isDrawingRef.current || !drawPointsRef.current.length) return
    closePointPopup()
    drawPointsRef.current.pop()
    renderDrawingPolygon(window.google, mapInstanceRef.current)
  }

  const renderDrawingPolygon = (google, map) => {
    const points = drawPointsRef.current
    if (polygonRef.current) {
      polygonRef.current.setMap(null)
      polygonRef.current = null
    }

    const ordered =
      points.length >= 3
        ? orderPointsRadially(points)
        : points.map((p) => ({ lat: p.lat(), lng: p.lng() }))

    if (ordered.length >= 2) {
      polygonRef.current = new google.maps.Polygon({
        paths: ordered,
        fillColor: "#9333ea",
        fillOpacity: 0.35,
        strokeColor: "#9333ea",
        strokeWeight: 2,
        clickable: false,
        editable: false,
        zIndex: 1,
      })
      polygonRef.current.setMap(map)
    }

    renderVertexMarkers(google, map, points)
    const nextCoordinates = ordered.map((point) => ({
      latitude: Number(point.lat.toFixed(6)),
      longitude: Number(point.lng.toFixed(6)),
    }))
    setCoordinates(nextCoordinates)
  }

  const drawEditablePolygon = (google, map, coords) => {
    const path = coords.map(
      (coord) => new google.maps.LatLng(coord.latitude, coord.longitude),
    )
    if (polygonRef.current) {
      polygonRef.current.setMap(null)
      polygonRef.current = null
    }
    pathMarkersRef.current.forEach((marker) => marker.setMap(null))
    pathMarkersRef.current = []

    const polygon = new google.maps.Polygon({
      paths: path,
      strokeColor: "#9333ea",
      strokeOpacity: 0.8,
      strokeWeight: 3,
      fillColor: "#9333ea",
      fillOpacity: 0.35,
      editable: true,
      draggable: false,
      clickable: true,
    })
    polygon.setMap(map)
    polygonRef.current = polygon

    const sync = () => {
      const polygonPath = polygon.getPath()
      const nextCoordinates = []
      polygonPath.forEach((latLng) => {
        nextCoordinates.push({
          latitude: Number(latLng.lat().toFixed(6)),
          longitude: Number(latLng.lng().toFixed(6)),
        })
      })
      closePointPopup()
      setPointWarning("")
      setCoordinates(nextCoordinates)
    }

    const polygonPath = polygon.getPath()
    google.maps.event.addListener(polygonPath, "set_at", sync)
    google.maps.event.addListener(polygonPath, "insert_at", sync)
    google.maps.event.addListener(polygonPath, "remove_at", sync)

    polygon.addListener("click", (event) => {
      if (event.vertex === undefined) return
      openPointPopup(google, map, event.latLng, event.vertex, () => {
        if (polygonPath.getLength() <= MIN_POINTS) {
          setPointWarning(`A zone needs at least ${MIN_POINTS} points. Drag this point instead, or add another one first.`)
          return
        }
        polygonPath.removeAt(event.vertex)
      })
    })

    const bounds = new google.maps.LatLngBounds()
    path.forEach((latLng) => bounds.extend(latLng))
    map.fitBounds(bounds)
  }

  const finishDrawing = () => {
    const google = window.google
    const map = mapInstanceRef.current
    if (!google || !map) return false

    const points = drawPointsRef.current
    if (points.length < MIN_POINTS) {
      alert(`Please click at least ${MIN_POINTS} points on the map.`)
      return false
    }

    const ordered = orderPointsRadially(points)
    const nextCoordinates = ordered.map((point) => ({
      latitude: Number(point.lat.toFixed(6)),
      longitude: Number(point.lng.toFixed(6)),
    }))
    setCoordinates(nextCoordinates)
    closePointPopup()
    drawEditablePolygon(google, map, nextCoordinates)
    return true
  }

  const toggleDrawingMode = () => {
    const google = window.google
    const map = mapInstanceRef.current
    if (!google || !map) {
      alert("Map is still loading.")
      return
    }

    if (isDrawing) {
      if (finishDrawing() === false) return
      isDrawingRef.current = false
      setIsDrawing(false)
    } else {
      if (
        coordinates.length > 0 &&
        !window.confirm("This removes the current polygon so you can draw it again. To fix a single point, drag it or click it instead. Continue?")
      ) {
        return
      }
      clearDrawing()
      isDrawingRef.current = true
      setIsDrawing(true)
      setIsPlacingRadius(false)
    }
  }

  const clearDrawing = () => {
    savedPolygonDrawnRef.current = true
    closePointPopup()
    setPointWarning("")
    drawPointsRef.current = []
    if (polygonRef.current) {
      polygonRef.current.setMap(null)
      polygonRef.current = null
    }
    pathMarkersRef.current.forEach((marker) => marker.setMap(null))
    pathMarkersRef.current = []
    setCoordinates([])
  }

  // Applies a map edit to one circle, or restores it if it would overlap another.
  const commitRadiusZone = (id, changes) => {
    const current = radiusZones.find((circle) => circle.id === id)
    if (!current) return
    const next = createRadiusZone({ ...current, ...changes })
    next.id = id

    const blockedBy = radiusZones.findIndex(
      (other) => other.id !== id && circlesOverlap(next, other, formData.unit),
    )
    if (blockedBy !== -1 || Number(next.radius) <= 0) {
      setRadiusWarning(
        blockedBy !== -1
          ? `Change not applied: it would overlap Radius ${blockedBy + 1}.`
          : "Change not applied: the radius is too small.",
      )
      setRadiusRedrawKey((key) => key + 1)
      return
    }
    setRadiusWarning("")
    setRadiusZones((prev) => prev.map((circle) => (circle.id === id ? next : circle)))
  }

  const drawRadiusZones = () => {
    const google = window.google
    const map = mapInstanceRef.current
    if (!google?.maps || !map) return

    radiusOverlaysRef.current.forEach((overlay) => {
      google.maps.event.clearInstanceListeners(overlay)
      overlay.setMap(null)
    })
    radiusOverlaysRef.current = []
    if (!formData.isRadiusEnabled) return

    radiusZones.forEach((zone, index) => {
      const color = radiusOverlaps.get(zone.id).length > 0 ? "#dc2626" : "#16a34a"
      const center = { lat: zone.latitude, lng: zone.longitude }
      const radiusMeters = toRadiusMeters(zone.radius, formData.unit)

      const circle = new google.maps.Circle({
        map,
        center,
        radius: radiusMeters,
        strokeColor: color,
        strokeOpacity: 0.85,
        strokeWeight: 2,
        fillColor: color,
        fillOpacity: 0.12,
        clickable: false,
        editable: !isDrawing && radiusMeters > 0,
        zIndex: 2,
      })
      const marker = new google.maps.Marker({
        map,
        position: center,
        draggable: !isDrawing,
        clickable: !isDrawing,
        label: { text: String(index + 1), color: "#ffffff", fontSize: "12px", fontWeight: "700" },
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 13,
          fillColor: color,
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2,
        },
        zIndex: 1100,
        title: `Radius ${index + 1}: drag to move`,
      })

      let isMarkerDragging = false
      const commitCenter = (latLng) =>
        commitRadiusZone(zone.id, { latitude: latLng.lat(), longitude: latLng.lng() })

      marker.addListener("dragstart", () => {
        isMarkerDragging = true
      })
      marker.addListener("drag", (event) => circle.setCenter(event.latLng))
      marker.addListener("dragend", (event) => commitCenter(event.latLng))
      circle.addListener("center_changed", () => {
        if (!isMarkerDragging) commitCenter(circle.getCenter())
      })
      circle.addListener("radius_changed", () => {
        commitRadiusZone(zone.id, { radius: metersToUnit(circle.getRadius(), formData.unit) })
      })

      radiusOverlaysRef.current.push(circle, marker)
    })
  }

  const placeRadiusZone = (latLng) => {
    const center = { latitude: latLng.lat(), longitude: latLng.lng() }
    // Shrink the default size when the click is close to another circle.
    const freeMeters = Math.min(
      ...radiusZones.map(
        (circle) => getDistanceMeters(center, circle) - toRadiusMeters(circle.radius, formData.unit),
      ),
      toRadiusMeters(DEFAULT_RADIUS, formData.unit),
    )
    const step = formData.unit === "miles" ? 1609.34 / 100 : 10
    const radius = Math.floor(freeMeters / step + 1e-6) / 100
    if (radius <= 0) {
      setRadiusWarning("This spot is inside or touching another radius. Click an empty spot.")
      return
    }
    setRadiusZones((prev) => [...prev, createRadiusZone({ ...center, radius })])
    setRadiusWarning("")
    setIsPlacingRadius(false)
  }

  const updateRadiusValue = (id, radius) => {
    setRadiusWarning("")
    setRadiusZones((prev) => prev.map((circle) => (circle.id === id ? { ...circle, radius } : circle)))
  }

  const removeRadiusZone = (id) => {
    setRadiusWarning("")
    setRadiusZones((prev) => prev.filter((circle) => circle.id !== id))
  }

  mapClickHandlerRef.current = (latLng) => {
    if (isPlacingRadius) {
      placeRadiusZone(latLng)
      return
    }
    if (!isDrawingRef.current) return
    if (drawPointsRef.current.length >= MAX_POINTS) {
      alert(`You can add at most ${MAX_POINTS} points. Click "Finish Drawing" to complete.`)
      return
    }
    closePointPopup()
    drawPointsRef.current.push(latLng)
    renderDrawingPolygon(window.google, mapInstanceRef.current)
  }

  const initializeMap = (google) => {
    if (!mapRef.current) return

    const map = new google.maps.Map(mapRef.current, {
      center: { lat: 20.5937, lng: 78.9629 },
      zoom: 5,
      mapTypeControl: true,
      mapTypeControlOptions: {
        style: google.maps.MapTypeControlStyle.HORIZONTAL_BAR,
        position: google.maps.ControlPosition.TOP_RIGHT,
        mapTypeIds: [
          google.maps.MapTypeId.ROADMAP,
          google.maps.MapTypeId.SATELLITE,
        ],
      },
      zoomControl: true,
      streetViewControl: false,
      fullscreenControl: true,
      scrollwheel: true,
      gestureHandling: "greedy",
      disableDoubleClickZoom: false,
      clickableIcons: false,
    })

    mapInstanceRef.current = map

    mapClickListenerRef.current = google.maps.event.addListener(map, "click", (event) => {
      mapClickHandlerRef.current?.(event.latLng)
    })

    setMapLoading(false)
  }

  const drawExistingZonesOnMap = (google, map) => {
    if (!existingZones.length) return

    existingZonesPolygonsRef.current.forEach((polygon) => polygon?.setMap(null))
    existingZonesPolygonsRef.current = []

    existingZones.forEach((zone) => {
      if (!Array.isArray(zone.coordinates) || zone.coordinates.length < 3) return

      const path = zone.coordinates
        .map((coord) => {
          const lat = typeof coord === "object" ? coord.latitude ?? coord.lat : null
          const lng = typeof coord === "object" ? coord.longitude ?? coord.lng : null
          if (lat === null || lng === null) return null
          return new google.maps.LatLng(lat, lng)
        })
        .filter(Boolean)

      if (path.length < 3) return

      const polygon = new google.maps.Polygon({
        paths: path,
        strokeColor: "#3b82f6",
        strokeOpacity: 0.6,
        strokeWeight: 2,
        fillColor: "#3b82f6",
        fillOpacity: 0.15,
        editable: false,
        draggable: false,
        clickable: !isDrawingRef.current,
        zIndex: 0,
      })

      polygon.setMap(map)
      existingZonesPolygonsRef.current.push(polygon)

      const radiusText = zone.isRadiusEnabled
        ? `<br/><small>Radius: ${formatZoneRadius(zone)}</small>`
        : ""

      const infoWindow = new google.maps.InfoWindow({
        content: `
          <div style="padding: 8px;">
            <strong>${zone.name || zone.zoneName || "Unnamed Zone"}</strong><br/>
            <small>Country: ${zone.country || "N/A"}</small>${radiusText}
          </div>
        `,
      })

      polygon.addListener("click", () => {
        infoWindow.setPosition(polygon.getPath().getAt(0))
        infoWindow.open(map)
      })
    })
  }

  useEffect(() => {
    if (!mapLoading && mapInstanceRef.current && existingZones.length > 0 && window.google) {
      drawExistingZonesOnMap(window.google, mapInstanceRef.current)
    }
  }, [existingZones, mapLoading])

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!formData.zoneName || !formData.country || coordinates.length < 3 || hasRadiusError) return

    try {
      setLoading(true)
      const validCoordinates = coordinates.map(normalizeCoordinate)

      const zoneData = {
        name: formData.zoneName,
        zoneName: formData.zoneName,
        country: formData.country,
        unit: formData.unit || "kilometer",
        coordinates: validCoordinates,
        isRadiusEnabled: Boolean(formData.isRadiusEnabled),
        radiusZones: radiusZones
          .map(({ latitude, longitude, radius }) => ({ latitude, longitude, radius: Number(radius) }))
          .filter((circle) => metersToUnit(toRadiusMeters(circle.radius, formData.unit), formData.unit) > 0),
        isActive: true,
      }

      if (isEditMode && id) {
        await adminAPI.updateZone(id, zoneData)
        alert("Zone updated successfully!")
      } else {
        await adminAPI.createZone(zoneData)
        alert("Zone created successfully!")
      }
      navigate("/admin/food/zone-setup")
    } catch (error) {
      let errorMessage = "Failed to save zone. Please try again."
      if (error.code === "ERR_NETWORK" || error.message === "Network Error" || !error.response) {
        errorMessage = "Cannot connect to server."
      } else if (error.response) {
        errorMessage = error.response.data?.message || error.response.data?.error || error.message
      } else {
        errorMessage = error.message || errorMessage
      }
      alert(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="p-4 lg:p-6 max-w-7xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <button
            onClick={() => navigate("/admin/food/zone-setup")}
            className="p-2 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-500 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {isEditMode ? "Edit Zone" : "Add New Zone"}
              </h1>
              <p className="text-sm text-slate-600">
                {isEditMode
                  ? "Update delivery zone and radius without redrawing every day"
                  : "Create a delivery zone and optional service radii"}
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-6">
              <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
                <h2 className="text-lg font-semibold text-slate-900 mb-4">Zone Details</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      Country <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={formData.country}
                      onChange={(e) => handleInputChange("country", e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    >
                      <option value="India">India</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      Zone name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.zoneName}
                      onChange={(e) => handleInputChange("zoneName", e.target.value)}
                      placeholder="Enter zone name"
                      className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      Unit <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={formData.unit}
                      onChange={(e) => handleInputChange("unit", e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    >
                      <option value="kilometer">Kilometers (km)</option>
                      <option value="miles">Miles (mi)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">Radius Control</h2>
                    <p className="text-sm text-slate-600 mt-1">
                      Add one or more service circles to this zone. Circles cannot overlap each other.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={formData.isRadiusEnabled}
                      onChange={(e) => {
                        handleInputChange("isRadiusEnabled", e.target.checked)
                        setIsPlacingRadius(false)
                        setRadiusWarning("")
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    Enable radius
                  </label>
                </div>

                {formData.isRadiusEnabled && (
                  <div className="space-y-3">
                    {radiusZones.length === 0 && (
                      <p className="text-sm text-slate-500">
                        No radius yet. Click <b>Add Radius</b>, then click the map where its center should be.
                      </p>
                    )}
                    {radiusZones.map((circle, index) => {
                      const overlapsWith = radiusOverlaps.get(circle.id)
                      return (
                        <div
                          key={circle.id}
                          className={`rounded-lg border p-3 ${
                            overlapsWith.length > 0 ? "border-red-300 bg-red-50" : "border-slate-200 bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-semibold text-slate-800 whitespace-nowrap">Radius {index + 1}</span>
                            <input
                              type="number"
                              min="0.01"
                              step="any"
                              required
                              aria-label={`Radius ${index + 1} size`}
                              value={circle.radius}
                              onChange={(e) => updateRadiusValue(circle.id, e.target.value)}
                              className="w-full min-w-0 px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <span className="text-sm text-slate-600">{unitLabel(formData.unit)}</span>
                            <button
                              type="button"
                              aria-label={`Show radius ${index + 1} on map`}
                              title="Show on map"
                              onClick={() => mapInstanceRef.current?.panTo({ lat: circle.latitude, lng: circle.longitude })}
                              className="p-2 text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
                            >
                              <LocateFixed className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete radius ${index + 1}`}
                              title="Delete radius"
                              onClick={() => removeRadiusZone(circle.id)}
                              className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <p className="mt-2 text-xs text-slate-500">
                            Center: {circle.latitude}, {circle.longitude}
                          </p>
                          {overlapsWith.length > 0 && (
                            <p className="mt-1 text-xs font-medium text-red-600">
                              Overlaps Radius {overlapsWith.join(", ")}. Reduce the size or move it to save.
                            </p>
                          )}
                        </div>
                      )
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        setRadiusWarning("")
                        setIsPlacingRadius((prev) => !prev)
                      }}
                      disabled={isDrawing || mapLoading}
                      className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isPlacingRadius ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      <span>{isPlacingRadius ? "Cancel" : "Add Radius"}</span>
                    </button>
                    {isPlacingRadius && (
                      <p className="text-sm text-slate-600">Click the map to set the center of the new radius.</p>
                    )}
                  </div>
                )}

                <div className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-800">
                  {formData.isRadiusEnabled
                    ? "Customers are served only inside these circles. Areas of the polygon outside every circle are not served. Drag a numbered center to move a circle, or drag its edge to resize it."
                    : "Radius is off: customers are served anywhere inside the polygon."}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-slate-900">Draw Zone on Map</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleDrawingMode}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                      isDrawing
                        ? "bg-red-600 text-white hover:bg-red-700"
                        : "bg-blue-600 text-white hover:bg-blue-700"
                    }`}
                  >
                    <Shapes className="w-4 h-4" />
                    <span>{isDrawing ? "Finish Drawing" : "Start Drawing"}</span>
                  </button>
                  {isDrawing && coordinates.length > 0 && (
                    <button
                      type="button"
                      onClick={undoLastPoint}
                      className="flex items-center gap-2 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
                    >
                      <Undo2 className="w-4 h-4" />
                      <span>Undo</span>
                    </button>
                  )}
                  {coordinates.length > 0 && (
                    <button
                      type="button"
                      onClick={clearDrawing}
                      className="flex items-center gap-2 px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition-colors"
                    >
                      <X className="w-4 h-4" />
                      <span>Clear</span>
                    </button>
                  )}
                </div>
              </div>

              {isDrawing && (
                <p className="text-sm text-slate-600 mb-4 bg-blue-50 p-3 rounded border border-blue-100">
                  Click on the map to add points ({MIN_POINTS}-{MAX_POINTS}), then click <b>Finish Drawing</b>.
                  Drag a point to move it, or click it to delete it.
                </p>
              )}
              {!isDrawing && coordinates.length > 0 && (
                <p className="text-sm text-slate-600 mb-4 bg-blue-50 p-3 rounded border border-blue-100">
                  Drag a point to move it, click it to delete it, or drag the faint dot between two points to add one.
                </p>
              )}
              {[pointWarning, formData.isRadiusEnabled && radiusWarning].filter(Boolean).map((warning) => (
                <p key={warning} role="alert" className="text-sm text-red-700 mb-4 bg-red-50 p-3 rounded border border-red-200">
                  {warning}
                </p>
              ))}

              <div className="mb-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    ref={autocompleteInputRef}
                    type="text"
                    placeholder="Search location on map..."
                    value={locationSearch}
                    onChange={(e) => setLocationSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                {coordinates.length > 0 && (
                  <p className="text-xs text-slate-600 mt-2">
                    Points drawn: <strong>{coordinates.length}</strong>
                    {coordinates.length < MIN_POINTS && (
                      <span className="text-red-600 ml-2">(Minimum {MIN_POINTS} points required)</span>
                    )}
                  </p>
                )}
              </div>

              <div className="relative" style={{ height: "600px" }}>
                <div ref={mapRef} className="w-full h-full rounded-lg" />
                {mapLoading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-100 rounded-lg">
                    <div className="text-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4" />
                      <p className="text-slate-600">Loading map...</p>
                    </div>
                  </div>
                )}
                {!googleMapsApiKey && !mapLoading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-100 rounded-lg">
                    <div className="text-center p-6">
                      <MapPin className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                      <p className="text-sm text-slate-600">Google Maps API key not found</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6">
            <button
              type="button"
              onClick={() => navigate("/admin/food/zone-setup")}
              className="px-6 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || coordinates.length < MIN_POINTS || !formData.zoneName || !formData.country || isDrawing || hasRadiusError}
              className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Zone</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
