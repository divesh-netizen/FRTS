import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { showError, showSuccess } from '../services/notificationService';
import zoneGroupService from '../services/zoneGroupService';

import { logout } from '../utils/auth';
import { calculatePolygonArea, calculatePolygonPerimeter, doPolygonsOverlap, isPointInPolygon } from '../utils/geometry';
import { generateAutoGridZones } from '../utils/autoGrid';
import { useGridSettings } from '../services/gridSettings';

//image loading using blob
import { usePreferences } from '../context/PreferencesContext';
import imageService from '../services/imageService';
import AutoGridPopup from '../components/zones/AutoGridPopup';
import ZoneGroupPanel from '../components/zones/ZoneGroupPanel';
import AutoGridLoader from '../components/zones/AutoGridLoader';
import GroupNamePopup from '../components/zones/GroupNamePopup';
import ZoneNamePopup from '../components/zones/ZoneNamePopup';
import ZoneEditPopup from '../components/zones/ZoneEditPopup';

const ZoneManagement = () => {
  const navigate = useNavigate();
  // Grid settings state
  const { zone_ft_to_px, zone_grid_lines_ft, grid_gap_px, GRID_SIZE_PX } = useGridSettings();

  // Image loading
  const { preferences, storeId } = usePreferences();
  const [imagePath, setImagePath] = useState(null);
  const [imageError, setImageError] = useState(null);

  // Image layout state
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
  const [actualImageSize, setActualImageSize] = useState({ width: 0, height: 0 });
  const [imageOffset, setImageOffset] = useState({ x: 0, y: 0 });

  // View transform
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Domain state
  const [zones, setZones] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selectedZone, setSelectedZone] = useState(null);
  const [highlightedGroup, setHighlightedGroup] = useState(null); // New state for visualizing groups
  const [activeTab, setActiveTab] = useState('zones'); // 'zones' | 'groups'

  // Auto-grid state
  const [autoGridArea, setAutoGridArea] = useState(null);
  const [isAutoGridMode, setIsAutoGridMode] = useState(false);
  const [showAutoGridPopup, setShowAutoGridPopup] = useState(false);
  const [selectedZones, setSelectedZones] = useState([]);
  const [autoGridLoading, setAutoGridLoading] = useState(false);
  const [autoGridProgress, setAutoGridProgress] = useState({
    total: 0,
    completed: 0
  });

  // Drawing state
  const [drawingMode, setDrawingMode] = useState(null); // null | 'freestyle' | 'rectangle' | 'square'
  const [showDrawingTools, setShowDrawingTools] = useState(false);
  const [currentPolygon, setCurrentPolygon] = useState([]);
  const [isDrawingShape, setIsDrawingShape] = useState(false);
  const [shapeStart, setShapeStart] = useState(null);
  const [shapeEnd, setShapeEnd] = useState(null);

  const [showNamePopup, setShowNamePopup] = useState(false);
  const [zoneName, setZoneName] = useState('');
  const [pendingPolygon, setPendingPolygon] = useState([]);

  const [mouseInBounds, setMouseInBounds] = useState(true);
  const [editingZone, setEditingZone] = useState(null);
  const [showEditPopup, setShowEditPopup] = useState(false);
  const [editMode, setEditMode] = useState(null); // null | 'name' | 'geometry'

  // Grouping
  const [isGroupingMode, setIsGroupingMode] = useState(false);
  const [selectedZonesForGrouping, setSelectedZonesForGrouping] = useState([]);
  const [showGroupNamePopup, setShowGroupNamePopup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupLevel, setGroupLevel] = useState(1); // popup target level (editing only)
  // separate state for the drawing tool target level (creation)
  const [groupDrawLevel, setGroupDrawLevel] = useState(1);

  // editingGroup
  const [editingGroup, setEditingGroup] = useState(null);

  // Legend filter state
  const [legendFilterLevel, setLegendFilterLevel] = useState(null);

  //Refs
  const containerRef = useRef(null);
  const imageRef = useRef(null);
  const svgRef = useRef(null);
  const drawingCompletedRef = useRef(false);

  // Check for overlap with existing zones
  const checkZoneOverlap = useCallback((newGeometry, excludeZoneId = null) => {
    if (!newGeometry || newGeometry.length < 3) return null;
    for (const zone of zones) {
      if (excludeZoneId && zone.id === excludeZoneId) continue;
      if (!zone.geometry || zone.geometry.length < 3) continue;
      if (doPolygonsOverlap(newGeometry, zone.geometry)) return zone.name;
    }
    return null;
  }, [zones]);

  // Prevent drawing in areas with existing zones
  const canDrawInArea = useCallback((point) => {
    if (!point || point.length !== 2) return true;
    for (const zone of zones) {
      if (!zone.geometry || zone.geometry.length < 3) continue;
      if (isPointInPolygon(point, zone.geometry)) return false;
    }
    return true;
  }, [zones]);

  // Centralized drawing resets
  const resetDrawingState = useCallback(() => {
    drawingCompletedRef.current = false;
    setCurrentPolygon([]);
    setDrawingMode(null);
    setShowDrawingTools(false);
    setIsDrawingShape(false);
    setShapeStart(null);
    setShapeEnd(null);
    setPendingPolygon([]);
    setShowNamePopup(false);
    setZoneName('');
    setEditingZone(null);
    setEditMode(null);
    setShowEditPopup(false);
  }, []);

  // Reset drawing state but keep drawing mode active for continuous drawing
  const resetDrawingStateKeepMode = useCallback(() => {
    drawingCompletedRef.current = false;
    setCurrentPolygon([]);
    setIsDrawingShape(false);
    setShapeStart(null);
    setShapeEnd(null);
    setPendingPolygon([]);
    setShowNamePopup(false);
    setZoneName('');
    setEditingZone(null);
    setEditMode(null);
    setShowEditPopup(false);
    // Keep drawingMode and showDrawingTools active for continuous drawing
  }, []);

  // Single source of truth for effective group level resolution
  const resolveEffectiveGroupLevel = useCallback(() => {
    return editingGroup ? groupLevel : groupDrawLevel;
  }, [editingGroup, groupLevel, groupDrawLevel]);

  // helper to append grouping selection with dedupe and single notification
  const appendGroupingSelection = useCallback((items) => {
    if (!items || items.length === 0) {
      showSuccess('No new items selected');
      return;
    }

    setSelectedZonesForGrouping(prev => {
      const map = new Map();
      prev.forEach(p => {
        if (p && p.id != null) map.set(p.id, p);
      });
      items.forEach(i => {
        if (i && i.id != null) map.set(i.id, i);
      });
      return Array.from(map.values());
    });

    showSuccess(`Selected ${items.length} items`);
  }, []);

  // Coordinate mapping helpers
  const mapCoordinate = useCallback((coord, isX = true) => {
    if (!imageDimensions.width || !imageDimensions.height || !actualImageSize.width || !actualImageSize.height || Number.isNaN(coord)) {
      return 0;
    }
    const originalDim = isX ? imageDimensions.width : imageDimensions.height;
    const displayedDim = isX ? actualImageSize.width : actualImageSize.height;
    const offset = isX ? imageOffset.x : imageOffset.y;
    const scaleFactor = displayedDim / originalDim;
    const mapped = (coord * scaleFactor) + offset;
    return Math.round(mapped * 100) / 100;
  }, [imageDimensions, actualImageSize, imageOffset]);

  const reverseMapCoordinate = useCallback((displayCoord, isX = true) => {
    if (!imageDimensions.width || !imageDimensions.height || !actualImageSize.width || !actualImageSize.height) return 0;

    // getMousePosition already handles zoom and pan, so we don't apply them here
    const originalDim = isX ? imageDimensions.width : imageDimensions.height;
    const displayedDim = isX ? actualImageSize.width : actualImageSize.height;
    const offset = isX ? imageOffset.x : imageOffset.y;
    const scaleFactor = displayedDim / originalDim;
    const originalCoord = (displayCoord - offset) / scaleFactor;

    return Math.round(originalCoord * 100) / 100;
  }, [imageDimensions, actualImageSize, imageOffset]);

  const getMousePosition = useCallback((e) => {
    if (!containerRef.current) return { x: 0, y: 0 };
    const rect = containerRef.current.getBoundingClientRect();

    // Get mouse position relative to container
    let x = e.clientX - rect.left;
    let y = e.clientY - rect.top;

    // The container has: transform: scale(zoomLevel) translate(panOffset.x/zoomLevel, panOffset.y/zoomLevel)
    // We need to reverse this transform to get coordinates in the unscaled, unpanned space
    x = (x - panOffset.x) / zoomLevel;
    y = (y - panOffset.y) / zoomLevel;

    return { x, y };
  }, [zoomLevel, panOffset]);

  const isPointNearStart = useCallback(
    (point, startPoint) => {
      if (!point || !startPoint) return false;

      const dynamicThresholdPx = Math.max(
        GRID_SIZE_PX * 0.25,
        8
      );

      const startX = mapCoordinate(startPoint[0], true);
      const startY = mapCoordinate(startPoint[1], false);
      const pointX = mapCoordinate(point[0], true);
      const pointY = mapCoordinate(point[1], false);

      const distance = Math.hypot(pointX - startX, pointY - startY);

      return distance <= dynamicThresholdPx;
    },
    [mapCoordinate, GRID_SIZE_PX]
  );

  const isWithinMapBounds = useCallback((x, y) => {
    const mx = reverseMapCoordinate(x, true);
    const my = reverseMapCoordinate(y, false);
    return mx >= 0 && mx <= imageDimensions.width && my >= 0 && my <= imageDimensions.height;
  }, [reverseMapCoordinate, imageDimensions]);

  // Single place to load/refresh zones
  const loadZones = useCallback(async () => {
  if (!storeId) return;

  try {
    const data = await zoneGroupService.getAll(storeId);

    const normalizedZones = (data || [])
      .filter(n => String(n.level) === "4")
      .map(n => {
        let geometry = [];

        if (Array.isArray(n.polygon)) {
          const polygon = n.polygon;

          if (
            polygon.length > 1 &&
            polygon[0][0] === polygon[polygon.length - 1][0] &&
            polygon[0][1] === polygon[polygon.length - 1][1]
          ) {
            geometry = polygon.slice(0, -1);
          } else {
            geometry = polygon;
          }
        }

        return {
          id: n.id,
          name: n.name,
          geometry
        };
      });

    const normalizedGroups = (data || [])
      .filter(n => String(n.level) !== "4")
      .map(n => ({
        ...n,
        level: parseInt(n.level, 10),
        child_group_ids: n.child_group_ids || []
      }));

    setZones(normalizedZones);
    setGroups(normalizedGroups);

  } catch (error) {
    showError('Failed to load zones');
    console.error(error);
  }
}, [storeId]);
  const refreshZones = useCallback(() => {
  return loadZones();
}, [loadZones]);

  const groupMap = useMemo(() => {
    const map = {};
    groups.forEach(g => {
      map[g.id] = g;
    });
    return map;
  }, [groups]);

  const collectLevel4Descendants = useCallback((groupId) => {
    const group = groupMap[groupId];
    if (!group) return [];

    let result = [];

    for (const childId of group.child_group_ids || []) {
      const childGroup = groupMap[childId];

      if (childGroup) {
        result.push(...collectLevel4Descendants(childId));
      } else {
        result.push(childId);
      }
    }

    return result;
  }, [groupMap]);

  const highlightedPolygonIds = useMemo(() => {
    if (!highlightedGroup) return [];
    return collectLevel4Descendants(highlightedGroup.id);
  }, [highlightedGroup, collectLevel4Descendants]);

  const polygonToParentGroupMap = useMemo(() => {
    const map = {};
    groups.forEach(g => {
      const polygonIds = collectLevel4Descendants(g.id);
      polygonIds.forEach(pid => {
        if (!map[pid] || (g.level || 0) > (map[pid].level || 0)) {
          map[pid] = g;
        }
      });
    });
    return map;
  }, [groups, collectLevel4Descendants]);

  // helper func to find intersecting items for grouping drawing based on target g Level
  const findIntersectingItemsForGroupDraw = useCallback((polygon, targetGroupLevel) => {
    if (!polygon || polygon.length < 3) return [];

    // If targetGroupLevel === 3, we should select polygons
    if (targetGroupLevel === 3) {
      return zones.filter(z => z.geometry && z.geometry.length >= 3 && doPolygonsOverlap(polygon, z.geometry));
    }

    const allowedChildLevel = targetGroupLevel + 1;
    const matchedGroups = groups.filter(g => {
      if (g.level !== allowedChildLevel) return false;
      const polygonIds = collectLevel4Descendants(g.id);
      if (!polygonIds || polygonIds.length === 0) return false;
      const groupZones = zones.filter(z => polygonIds.includes(z.id));
      return groupZones.some(z => z.geometry && doPolygonsOverlap(polygon, z.geometry));
    });

    return matchedGroups;
  }, [zones, groups, collectLevel4Descendants]);

  // Image loader
  useEffect(() => {
    const loadFloorPlan = async () => {
      if (!preferences?.length) return;

      try {
        setImageLoaded(false);
        setImageError(null);

        const { url, width, height } =
          await imageService.loadFloorPlanFromPreferences(preferences);

        setImagePath(url);
        setImageDimensions({ width, height });
        setImageLoaded(true);
      } catch (error) {
        console.error('Failed to load floor plan:', error);

        setImageError('No floor plan found for this store.');
        setImageLoaded(false);
      }
    };

    loadFloorPlan();
  }, [preferences]);

  // load zones when image OR store changes
  useEffect(() => {
    if (imageLoaded && imageDimensions.width && imageDimensions.height && storeId) {
      loadZones();
    }
  }, [imageLoaded, imageDimensions, storeId, loadZones]);

  // Reset selections when store changes
  useEffect(() => {
    setZones([]);
    setGroups([]);
    setSelectedZone(null);
    setSelectedZones([]);
    setHighlightedGroup(null);
  }, [storeId]);
  // Resize/fit calculation
  useEffect(() => {
    let timeoutId;
    const updateSizes = () => {
      if (containerRef.current && imageRef.current && imageLoaded) {
        const containerRect = containerRef.current.getBoundingClientRect();
        const containerAspect = containerRect.width / containerRect.height;
        const imageAspect = imageDimensions.width / imageDimensions.height;

        let actualWidth, actualHeight, offsetX, offsetY;
        if (imageAspect > containerAspect) {
          actualWidth = containerRect.width;
          actualHeight = containerRect.width / imageAspect;
          offsetX = 0;
          offsetY = (containerRect.height - actualHeight) / 2;
        } else {
          actualWidth = containerRect.height * imageAspect;
          actualHeight = containerRect.height;
          offsetX = (containerRect.width - actualWidth) / 2;
          offsetY = 0;
        }

        setActualImageSize({ width: actualWidth, height: actualHeight });
        setImageOffset({ x: offsetX, y: offsetY });
      }
    };

    const handler = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(updateSizes, 50); // Faster response
    };

    const resizeObserver = new ResizeObserver(handler);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    updateSizes();
    window.addEventListener('resize', handler);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handler);
      clearTimeout(timeoutId);
    };
  }, [imageLoaded, imageDimensions]);

  // Zoom controls
  const handleZoomIn = useCallback(() => setZoomLevel(prev => Math.min(prev * 1.2, 5)), []);
  const handleZoomOut = useCallback(() => setZoomLevel(prev => {
    const newZoom = Math.max(prev / 1.2, 0.5);
    if (newZoom <= 1) setPanOffset({ x: 0, y: 0 });
    return newZoom;
  }), []);
  const handleResetZoom = useCallback(() => { setZoomLevel(1); setPanOffset({ x: 0, y: 0 }); }, []);

  // Drawing handlers
  const createShapePolygon = useCallback((start, end, shapeType) => {
    if (!start || !end) return [];
    if (shapeType === 'rectangle') {
      return [
        [start.x, start.y],
        [end.x, start.y],
        [end.x, end.y],
        [start.x, end.y]
      ];
    } else if (shapeType === 'square') {
      const size = Math.min(Math.abs(end.x - start.x), Math.abs(end.y - start.y));
      const endX = start.x + (end.x > start.x ? size : -size);
      const endY = start.y + (end.y > start.y ? size : -size);
      return [
        [start.x, start.y],
        [endX, start.y],
        [endX, endY],
        [start.x, endY]
      ];
    }
    return [];
  }, []);

  const handleGeometryEditSubmit = useCallback(async (polygonData = null) => {
    const geometryToUse = polygonData || pendingPolygon;
    if (!zoneName.trim()) {
      showError('Please enter a zone name');
      return;
    }

    // Check overlapping excluding current zone
    const overlapping = checkZoneOverlap(geometryToUse, editingZone?.id);
    if (overlapping) {
      showError(`Cannot draw zone overlapping with "${overlapping}".`);
      return;
    }

    try {
      await zoneGroupService.updateNode(editingZone.id, {
        name: zoneName.trim(),
        level: 4,
        polygon: geometryToUse,
        storeAreaId: storeId
      });
      resetDrawingState();
      showSuccess('Zone updated successfully');
      await refreshZones();
    } catch (error) {
      showError('Failed to update zone');
      console.error('Error updating zone:', error);
    }
  }, [pendingPolygon, zoneName, checkZoneOverlap, editingZone, resetDrawingState, refreshZones, storeId]);

  // Handler to complete freestyle polygon when clicking start point
  const handleCompleteFreestylePolygon = useCallback(() => {
    if (drawingCompletedRef.current) return;
    drawingCompletedRef.current = true;
    if (drawingMode === 'freestyle' && currentPolygon.length >= 3) {
      const completedPolygon = [...currentPolygon];

      if (isGroupingMode) {
        // Determine effective level (use centralized resolver)
        const effectiveLevel = resolveEffectiveGroupLevel();

        // Freestyle group selection logic
        const intersectingItems = findIntersectingItemsForGroupDraw(completedPolygon, effectiveLevel);

        if (intersectingItems.length > 0) {
          const allowedChildLevel = effectiveLevel + 1;
          const validItems = intersectingItems.filter(item => {
            if (effectiveLevel === 3) return true;
            return item.level === allowedChildLevel;
          });

          // compute new items relative to current selection
          const prevIds = new Set(selectedZonesForGrouping.map(z => z.id));
          const newItems = validItems.filter(item => !prevIds.has(item.id));

          if (newItems.length > 0) {
            appendGroupingSelection(newItems);
          } else {
            showSuccess('No new items selected');
          }

          // DO NOT set groupLevel here — groupLevel is editing-only
        }
        resetDrawingStateKeepMode();
        setIsGroupingMode(true);
      } else {
        setPendingPolygon(completedPolygon);
        if (editMode === 'geometry') {
          handleGeometryEditSubmit(completedPolygon);
        } else {
          // Auto-name logic for freestyle
          const centerX = Math.round(completedPolygon.reduce((sum, p) => sum + p[0], 0) / completedPolygon.length);
          const centerY = Math.round(completedPolygon.reduce((sum, p) => sum + p[1], 0) / completedPolygon.length);
          const autoName = `Zone (${centerX}, ${centerY})`;

          const overlapping = checkZoneOverlap(completedPolygon, null);
          if (overlapping) {
            showError(`Cannot draw zone overlapping with "${overlapping}".`);
            resetDrawingStateKeepMode();
            return;
          }

          zoneGroupService.createNode({
            name: autoName,
            level: 4,
            polygon: completedPolygon,
            storeAreaId: storeId
          })
            .then(() => {
              showSuccess(`Zone "${autoName}" created successfully`);
              refreshZones();
              resetDrawingStateKeepMode(); // Keep drawing mode active
            })
            .catch((error) => {
              showError('Failed to create zone');
              console.error('Error creating auto-named zone:', error);
              resetDrawingStateKeepMode();
            });
        }
      }
    }
  }, [
    drawingMode,
    currentPolygon,
    isGroupingMode,
    findIntersectingItemsForGroupDraw,
    groupDrawLevel,
    editMode,
    checkZoneOverlap,
    handleGeometryEditSubmit,
    resetDrawingStateKeepMode,
    refreshZones,
    editingGroup,
    selectedZonesForGrouping,
    appendGroupingSelection,
    resolveEffectiveGroupLevel
  ]);

  const handleMouseDown = useCallback((e) => {
    if (showGroupNamePopup || showNamePopup || showEditPopup) return;

    if (drawingMode) {
      const { x, y } = getMousePosition(e);
      const originalX = reverseMapCoordinate(x, true);
      const originalY = reverseMapCoordinate(y, false);

      // SHIFT + Click → create single AutoGrid zone
      if (drawingMode === 'rectangle' && isAutoGridMode && e.shiftKey && e.target === svgRef.current) {

        const gridX = Math.floor(originalX / GRID_SIZE_PX) * GRID_SIZE_PX;
        const gridY = Math.floor(originalY / GRID_SIZE_PX) * GRID_SIZE_PX;

        const polygon = [
          [gridX, gridY],
          [gridX + GRID_SIZE_PX, gridY],
          [gridX + GRID_SIZE_PX, gridY + GRID_SIZE_PX],
          [gridX, gridY + GRID_SIZE_PX]
        ];

        const overlapping = checkZoneOverlap(polygon);

        if (overlapping) {
          showError(`Cannot create zone overlapping with "${overlapping}"`);
          return;
        }

        zoneGroupService.createNode({
          name: `Zone (${gridX}, ${gridY})`,
          level: 4,
          polygon,
          storeAreaId: storeId
        })
        .then(() => {
          showSuccess("Zone created");
          refreshZones();
        })
        .catch(() => showError("Failed to create zone"));

        return;
      }

      if (
        originalX < 0 ||
        originalX > imageDimensions.width ||
        originalY < 0 ||
        originalY > imageDimensions.height
      ) {
        return;
      }

      // Prevent drawing in areas with existing zones (except in grouping mode or autogrid mode)
      if (!isGroupingMode && !isAutoGridMode && !canDrawInArea([originalX, originalY])) {
        showError('Cannot draw in an area that already has a zone');
        return;
      }

      if (drawingMode === 'freestyle') {
        const newPoint = [originalX, originalY];

        if (
          currentPolygon.length >= 3 &&
          isPointNearStart(newPoint, currentPolygon[0])
        ) {
          handleCompleteFreestylePolygon();
          return;
        }

        setCurrentPolygon(prev => [...prev, newPoint]);
        return;
      }

      setShapeStart({ x: originalX, y: originalY });
      setIsDrawingShape(true);
      return;
    }

    if (e.target === svgRef.current) setSelectedZone(null);

    if (zoomLevel > 1) {
      setIsDragging(true);
      setDragStart({
        x: e.clientX - panOffset.x,
        y: e.clientY - panOffset.y
      });
    }
  }, [
    drawingMode,
    currentPolygon,
    isPointNearStart,
    getMousePosition,
    reverseMapCoordinate,
    imageDimensions,
    zoomLevel,
    panOffset,
    showGroupNamePopup,
    showNamePopup,
    showEditPopup,
    handleCompleteFreestylePolygon,
    canDrawInArea,
    isGroupingMode,
    isAutoGridMode,
    storeId,
  ]);

  const handleMouseMove = useCallback((e) => {
    if (drawingMode) {
      const { x, y } = getMousePosition(e);
      setMouseInBounds(isWithinMapBounds(x, y));
    }

    if (isDragging && zoomLevel > 1 && !drawingMode) {
      setPanOffset({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
    } else if (drawingMode && isDrawingShape && shapeStart) {
      const { x, y } = getMousePosition(e);
      const originalX = reverseMapCoordinate(x, true);
      const originalY = reverseMapCoordinate(y, false);
      const clampedX = Math.max(0, Math.min(imageDimensions.width, originalX));
      const clampedY = Math.max(0, Math.min(imageDimensions.height, originalY));
      setShapeEnd({ x: clampedX, y: clampedY });
    }
  }, [drawingMode, getMousePosition, isWithinMapBounds, isDragging, zoomLevel, dragStart, isDrawingShape, shapeStart, reverseMapCoordinate, imageDimensions]);

  const handleMouseUp = useCallback((e) => {
    if (showGroupNamePopup || showNamePopup || showEditPopup) return;

    if (isDragging) {
      setIsDragging(false);
      return;
    }

    const finishDrawing = async (polygon) => {
      if (!polygon || polygon.length < 3) {
        resetDrawingStateKeepMode();
        return;
      }

      // AUTOGRID INTERCEPT
      if (drawingMode === 'rectangle' && isAutoGridMode) {

        const { zones: generatedZones } = generateAutoGridZones(
          polygon,
          zones,
          {
            zone_ft_to_px,
            zone_grid_lines_ft,
            grid_gap_px
          }
        );

        // If no zones can be created -> show notification instead of popup
        if (!generatedZones || generatedZones.length === 0) {
          showError(
            'No zones available in the selected area. Please choose a different area to create zones.'
          );

          setIsAutoGridMode(false);
          setAutoGridArea(null);
          resetDrawingState();
          return;
        }

        // Only open popup if zones exist
        setAutoGridArea(polygon);
        setIsAutoGridMode(false);
        resetDrawingState();
        setShowAutoGridPopup(true);

        return;
      }

      // GROUPING FLOW
      if (isGroupingMode) {
        // determine effective level using resolver
        const effectiveLevel = resolveEffectiveGroupLevel();

        const intersectingItems = findIntersectingItemsForGroupDraw(polygon, effectiveLevel);

        if (intersectingItems.length > 0) {
          const allowedChildLevel = effectiveLevel + 1;

          const validItems = intersectingItems.filter(item => {
            if (effectiveLevel === 3) return true;
            return item.level === allowedChildLevel;
          });

          // compute new items relative to current selection
          const prevIds = new Set(selectedZonesForGrouping.map(z => z.id));
          const newItems = validItems.filter(item => !prevIds.has(item.id));

          if (newItems.length > 0) {
            appendGroupingSelection(newItems);
          } else {
            showSuccess('No new items selected');
          }

          // DO NOT set groupLevel here — editing-only
        }
        resetDrawingStateKeepMode();
        setIsGroupingMode(true);
        return;
      }

      setPendingPolygon(polygon);

      if (editMode === 'geometry') {
        await handleGeometryEditSubmit(polygon);
        return;
      }

      const centerX = Math.round(
        polygon.reduce((sum, p) => sum + p[0], 0) / polygon.length
      );
      const centerY = Math.round(
        polygon.reduce((sum, p) => sum + p[1], 0) / polygon.length
      );

      const autoName = `Zone (${centerX}, ${centerY})`;

      const overlapping = checkZoneOverlap(polygon, null);
      if (overlapping) {
        showError(`Cannot draw zone overlapping with "${overlapping}".`);
        resetDrawingStateKeepMode();
        return;
      }

      try {
        await zoneGroupService.createNode({
          name: autoName,
          level: 4,
          polygon,
          storeAreaId: storeId
        });

        showSuccess(`Zone "${autoName}" created successfully`);
        await refreshZones();
        resetDrawingStateKeepMode();
      } catch (error) {
        showError('Failed to create zone');
        console.error(error);
        resetDrawingStateKeepMode();
      }
    };

    if (drawingMode && isDrawingShape && shapeStart) {
      if (drawingCompletedRef.current) return;
      drawingCompletedRef.current = true;
      const { x, y } = getMousePosition(e);

      const originalX = reverseMapCoordinate(x, true);
      const originalY = reverseMapCoordinate(y, false);

      const clampedX = Math.max(0, Math.min(imageDimensions.width, originalX));
      const clampedY = Math.max(0, Math.min(imageDimensions.height, originalY));

      const polygon = createShapePolygon(
        shapeStart,
        { x: clampedX, y: clampedY },
        drawingMode
      );

      setIsDrawingShape(false);
      setShapeStart(null);
      setShapeEnd(null);

      finishDrawing(polygon);
    }
  }, [
    showGroupNamePopup,
    showNamePopup,
    showEditPopup,
    isDragging,
    drawingMode,
    isAutoGridMode,
    isGroupingMode,
    findIntersectingItemsForGroupDraw,
    groupDrawLevel,
    editMode,
    shapeStart,
    getMousePosition,
    reverseMapCoordinate,
    imageDimensions,
    createShapePolygon,
    handleGeometryEditSubmit,
    checkZoneOverlap,
    refreshZones,
    resetDrawingState,
    resetDrawingStateKeepMode,
    editingGroup,
    selectedZonesForGrouping,
    appendGroupingSelection,
    resolveEffectiveGroupLevel
  ]);

  const handleAutoGridConfirm = async () => {
    if (!autoGridArea) return;

    const { zones: generatedZones, skipped } =
      generateAutoGridZones(autoGridArea, zones, {
        zone_ft_to_px,
        zone_grid_lines_ft,
        grid_gap_px
      });

    if (generatedZones.length === 0) {
      showError('No zones could be generated for this area');
      setShowAutoGridPopup(false);
      setAutoGridArea(null);
      return;
    }

    if (generatedZones.length > 500) {
      const proceed = confirm(
        `This will create ${generatedZones.length} zones. Continue?`
      );
      if (!proceed) return;
    }

    const BATCH_SIZE = 10;
    const BATCH_DELAY_MS = 150;

    setAutoGridLoading(true);
    setAutoGridProgress({
      total: generatedZones.length,
      completed: 0
    });

    let successCount = 0;
    let failureCount = 0;

    try {
      for (let i = 0; i < generatedZones.length; i++) {
        const polygon = generatedZones[i];

        try {
          const pixelPolygon = polygon.map(([x, y]) => [
            Math.round(x),
            Math.round(y)
          ]);

          if (pixelPolygon.length < 3) {
            failureCount++;
            continue;
          }

          const hasInvalidCoords = pixelPolygon.some(
            ([x, y]) => !Number.isFinite(x) || !Number.isFinite(y)
          );

          if (hasInvalidCoords) {
            failureCount++;
            continue;
          }

          const centerX = Math.round(
            pixelPolygon.reduce((s, p) => s + p[0], 0) / pixelPolygon.length
          );
          const centerY = Math.round(
            pixelPolygon.reduce((s, p) => s + p[1], 0) / pixelPolygon.length
          );

          await zoneGroupService.createNode({
            name: `Zone (${centerX}, ${centerY})`,
            level: 4,
            polygon: pixelPolygon,
            storeAreaId: storeId
          });

          successCount++;
        } catch (err) {
          console.error('AutoGrid zone creation failed:', err);
          failureCount++;
        }

        setAutoGridProgress(prev => ({
          ...prev,
          completed: prev.completed + 1
        }));

        // Throttle every batch
        if ((i + 1) % BATCH_SIZE === 0) {
          await new Promise(res => setTimeout(res, BATCH_DELAY_MS));
        }
      }

      if (successCount > 0) {
        showSuccess(
          `${successCount} zones created` +
          (failureCount ? `, ${failureCount} failed` : '') +
          (skipped ? `, ${skipped} skipped` : '')
        );
      } else {
        showError('Failed to create any zones');
      }
    } finally {
      setAutoGridLoading(false);
      setShowAutoGridPopup(false);
      setAutoGridArea(null);
      refreshZones();
    }
  };

  const handleAutoGridCancel = () => {
    if (autoGridLoading) return;

    setShowAutoGridPopup(false);
    setAutoGridArea(null);
  };

  // global mouse listeners to ensure drag works outside svg
  useEffect(() => {
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  // UI and editing flow handlers
  const handleSvgClick = useCallback((e) => {
    if (e.target === e.currentTarget) {
      setSelectedZone(null);
      setSelectedZones([]);
      setHighlightedGroup(null);
      setLegendFilterLevel(null);
    }
    e.stopPropagation();
  }, []);

  const handleImageClick = useCallback((e) => {
    setSelectedZone(null);
    setSelectedZones([]);
    setHighlightedGroup(null);
    e.stopPropagation();
  }, []);

  const startDrawing = (mode, options = {}) => {
    drawingCompletedRef.current = false;
    // AutoGrid mode flag
    if (options.autoGrid) {
      setIsAutoGridMode(true);
    } else {
      setIsAutoGridMode(false);
    }

    // If in groups tab and not in grouping mode, start grouping mode first
    if (activeTab === 'groups' && !isGroupingMode) {
      setIsGroupingMode(true);
    }

    if (options.level) {
      // creation uses groupDrawLevel only
      setGroupDrawLevel(options.level);
    }

    // Clear previous drawing state
    setCurrentPolygon([]);
    setIsDrawingShape(false);
    setShapeStart(null);
    setShapeEnd(null);
    setPendingPolygon([]);
    setShowNamePopup(false);
    setZoneName('');
    setEditingZone(null);
    setEditMode(null);
    setShowEditPopup(false);

    setDrawingMode(mode);
    setShowDrawingTools(true);

    if (activeTab === 'groups') {
      setIsGroupingMode(true);
    }
  };

  // global delete handler for zones
  useEffect(() => {
    const handler = (e) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;

      if (
        showNamePopup ||
        showEditPopup ||
        showGroupNamePopup ||
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }

      if (selectedZones.length > 0) {
        e.preventDefault();
        deleteZonesBulk(selectedZones.map(z => z.id));
      } else if (selectedZone) {
        e.preventDefault();
        deleteZone(selectedZone.id);
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [
    selectedZones,
    selectedZone,
    showNamePopup,
    showEditPopup,
    showGroupNamePopup
  ]);

  const startEditingZone = (zone) => {
    setEditingZone(zone);
    setZoneName(zone.name);
    setEditMode('name');
    setShowEditPopup(true);
  };

  const handleRedrawGeometry = () => {
    setShowEditPopup(false);
    setEditMode('geometry');
    setZoneName(editingZone?.name || '');
    setShowNamePopup(true);
  };

  const handleEditSubmit = async () => {
    if (!zoneName.trim()) {
      showError('Please enter a zone name');
      return;
    }
    try {
      await zoneGroupService.updateNode(editingZone.id, {
        name: zoneName.trim(),
        level: 4,
        storeAreaId: storeId
      });
      resetDrawingState();
      showSuccess('Zone name updated successfully');
      await refreshZones();
      if (selectedZone?.id === editingZone.id) {
        setSelectedZone(prev => prev ? { ...prev, name: zoneName.trim() } : prev);
      }
    } catch (error) {
      showError('Failed to update zone');
      console.error('Error updating zone:', error);
    }
  };

  const handleEditCancel = () => {
    resetDrawingState();
  };

  const handleGeometryEditCancel = () => {
    resetDrawingState();
  };

  const handleNameSubmit = async () => {
    if (!zoneName.trim()) {
      showError('Please enter a zone name');
      return;
    }

    const overlapping = checkZoneOverlap(pendingPolygon, editMode === 'geometry' ? editingZone?.id : null);
    if (overlapping) {
      showError(`Cannot draw zone overlapping with "${overlapping}". Zones cannot overlap each other.`);
      return;
    }

    if (editMode === 'geometry') {
      await handleGeometryEditSubmit();
      return;
    }

    try {
      await zoneGroupService.createNode({
        name: zoneName.trim(),
        level: 4,
        polygon: pendingPolygon,
        storeAreaId: storeId
      });
      resetDrawingStateKeepMode(); // Keep drawing mode active
      showSuccess('Zone created successfully');
      await refreshZones();
    } catch (error) {
      showError('Failed to create zone');
      console.error('Error creating zone:', error);
    }
  };

  const handleNameCancel = () => {
    if (editMode === 'geometry') {
      handleGeometryEditCancel();
    } else {
      resetDrawingState();
    }
  };

  const cancelDrawing = () => {
    // Always use resetDrawingState to ensure complete cleanup
    resetDrawingState();
    setAutoGridArea(null);
    setIsAutoGridMode(false);
    setShowAutoGridPopup(false);

    // Additional cleanup for grouping mode if in groups tab
    if (activeTab === 'groups') {
      setIsGroupingMode(false);
      setSelectedZonesForGrouping([]);
      setEditingGroup(null);
    }
  };

  const deleteZone = async (zoneId) => {
    if (!confirm('Are you sure you want to delete this zone?')) return;
    try {
      await zoneGroupService.deleteNode(zoneId, storeId);
      setSelectedZone(null);
      showSuccess('Zone deleted successfully');
      await refreshZones();
    } catch (error) {
      showError('Failed to delete zone');
      console.error('Error deleting zone:', error);
    }
  };
  const deleteZonesBulk = async (zoneIds) => {
    if (!zoneIds.length) return;

    if (!confirm(`Delete ${zoneIds.length} selected zones?`)) return;

    try {
      await Promise.all(zoneIds.map(id => zoneGroupService.deleteNode(id, storeId)));
      showSuccess(`${zoneIds.length} zones deleted successfully`);
      setSelectedZone(null);
      setSelectedZones([]);
      await refreshZones();
    } catch (error) {
      showError('Failed to delete selected zones');
      console.error(error);
    }
  };

  // ---------- Create / Update group handlers (fixed, single source-of-truth) ----------
  const handleCreateGroup = async () => {
    if (!groupName.trim()) {
      showError('Group name is required');
      return;
    }

    if (selectedZonesForGrouping.length < 1) {
      showError('Select at least one item');
      return;
    }

    const effectiveLevel = resolveEffectiveGroupLevel();
    const allowedChildLevel = effectiveLevel + 1;

    const invalidSelection = selectedZonesForGrouping.some(item => {
      const groupItem = groups.find(g => g.id === item.id);

      if (!groupItem) {
        // raw zone item (level 4) is only valid when creating a level 3 group
        return effectiveLevel !== 3;
      }

      return groupItem.level !== allowedChildLevel;
    });

    if (invalidSelection) {
      showError(
        `Level ${effectiveLevel} groups can only contain Level ${allowedChildLevel} items.`
      );
      return;
    }

    try {
      await zoneGroupService.createNode({
        name: groupName.trim(),
        level: effectiveLevel,
        childGroupIds: selectedZonesForGrouping.map(z => z.id),
        storeAreaId: storeId
      });

      showSuccess('Group created successfully');

      setGroupName('');
      setSelectedZonesForGrouping([]);
      setShowGroupNamePopup(false);
      setIsGroupingMode(false);
      setEditingGroup(null);

      resetDrawingState();
      await refreshZones();
    } catch (error) {
      showError('Failed to create group');
      console.error(error);
    }
  };

  const handleUpdateGroup = async () => {
    if (!groupName.trim()) {
      showError('Group name is required');
      return;
    }

    if (selectedZonesForGrouping.length < 1) {
      showError('Select at least one item');
      return;
    }

    const effectiveLevel = resolveEffectiveGroupLevel();
    const allowedChildLevel = effectiveLevel + 1;

    const invalidSelection = selectedZonesForGrouping.some(item => {
      const groupItem = groups.find(g => g.id === item.id);

      if (!groupItem) {
        return effectiveLevel !== 3;
      }

      return groupItem.level !== allowedChildLevel;
    });

    if (invalidSelection) {
      showError(
        `Level ${effectiveLevel} groups can only contain Level ${allowedChildLevel} items.`
      );
      return;
    }

    try {
      await zoneGroupService.updateNode(editingGroup.id, {
        name: groupName.trim(),
        level: effectiveLevel,
        childGroupIds: selectedZonesForGrouping.map(z => z.id),
        storeAreaId: storeId
      });

      showSuccess('Group updated successfully');

      setEditingGroup(null);
      setGroupName('');
      setSelectedZonesForGrouping([]);
      setShowGroupNamePopup(false);
      setIsGroupingMode(false);

      resetDrawingState();
      await refreshZones();
    } catch (error) {
      showError('Failed to update group');
      console.error(error);
    }
  };
  // ------------------------------------------------------------------------------------

  const startEditingGroup = (group) => {
    setEditingGroup(group);
    setGroupName(group.name);
    setGroupLevel(group.level || 1);

    // Sync draw-level too so subsequent creation uses a sensible default
    setGroupDrawLevel(group.level || 1);

    // Pre select the items that belong to this group depending on its level
    if ((group.level || 1) === 3) {
      const polygonIds = collectLevel4Descendants(group.id);
      const groupZones = zones.filter(z => polygonIds.includes(z.id));
      setSelectedZonesForGrouping(groupZones);
    } else {
      const childGroups = (group.child_group_ids || []).map(cid => groups.find(g => g.id === cid)).filter(Boolean);
      setSelectedZonesForGrouping(childGroups);
    }

    setIsGroupingMode(true);
    showSuccess(`Editing group "${group.name}". Modify selection then click Update.`);
  };

  // autogrid memo , include grid settings so estimate updates when they change
  const autoGridEstimate = useMemo(() => {
    if (!autoGridArea) return { zones: 0, skipped: 0 };
    const result = generateAutoGridZones(autoGridArea, zones, {
      zone_ft_to_px,
      zone_grid_lines_ft,
      grid_gap_px
    });

    return { zones: result.zones.length, skipped: result.skipped };
  }, [autoGridArea, zones, zone_ft_to_px, zone_grid_lines_ft, grid_gap_px]);

  const autoGridLines = useMemo(() => {
    if (!isAutoGridMode || !imageDimensions.width || !imageDimensions.height) {
      return null;
    }

    const lines = [];

    // vertical grid lines
    for (let x = 0; x <= imageDimensions.width; x += GRID_SIZE_PX) {
      lines.push(
        <line
          key={`v-${x}`}
          x1={mapCoordinate(x, true)}
          y1={mapCoordinate(0, false)}
          x2={mapCoordinate(x, true)}
          y2={mapCoordinate(imageDimensions.height, false)}
          className="autogrid-line"
        />
      );
    }

    // horizontal grid lines
    for (let y = 0; y <= imageDimensions.height; y += GRID_SIZE_PX) {
      lines.push(
        <line
          key={`h-${y}`}
          x1={mapCoordinate(0, true)}
          y1={mapCoordinate(y, false)}
          x2={mapCoordinate(imageDimensions.width, true)}
          y2={mapCoordinate(y, false)}
          className="autogrid-line"
        />
      );
    }

    return <g className="autogrid-grid">{lines}</g>;
  }, [
    isAutoGridMode,
    imageDimensions,
    mapCoordinate,
    GRID_SIZE_PX
  ]);

  const toggleZoneSelection = (item) => {
    setSelectedZonesForGrouping(prev => {
      const exists = prev.some(z => z.id === item.id);
      if (exists) return prev.filter(z => z.id !== item.id);
      return [...prev, item];
    });
  };

  const renderedPolygons = useMemo(() => [...zones]
    .sort((a, b) => {
      const aHighlighted = highlightedPolygonIds.includes(a.id);
      const bHighlighted = highlightedPolygonIds.includes(b.id);

      const aParent = polygonToParentGroupMap[a.id];
      const bParent = polygonToParentGroupMap[b.id];

      const aLevel = aParent?.level || 0;
      const bLevel = bParent?.level || 0;

      // Highlighted group polygons always on top
      if (aHighlighted && !bHighlighted) return 1;
      if (!aHighlighted && bHighlighted) return -1;

      // Legend filtered level polygons next
      if (legendFilterLevel) {
        const aMatch = aLevel === legendFilterLevel;
        const bMatch = bLevel === legendFilterLevel;

        if (aMatch && !bMatch) return 1;
        if (!aMatch && bMatch) return -1;
      }

      //Higher level groups render above lower level groups
      return aLevel - bLevel;
    })
    .map((zone, index) => {
      if (!zone.geometry || !Array.isArray(zone.geometry) || zone.geometry.length === 0) return null;
      const points = zone.geometry.map(([x, y]) => `${mapCoordinate(x, true)},${mapCoordinate(y, false)}`).join(' ');
      const isSelected = selectedZone?.id === zone.id || selectedZones.some(z => z.id === zone.id);

      let isSelectedForGrouping = false;

      if (isGroupingMode) {
        const effectiveLevel = resolveEffectiveGroupLevel();

        if (effectiveLevel === 3) {
          // Level 3 selects raw zones
          isSelectedForGrouping =
            selectedZonesForGrouping.some(z => z.id === zone.id);
        } else {
          // Level 1, 2  selected items are groups
          isSelectedForGrouping = selectedZonesForGrouping.some(group => {
            const polygonIds = collectLevel4Descendants(group.id);
            return polygonIds.includes(zone.id);
          });
        }
      }
      const isGroupHighlighted = highlightedPolygonIds.includes(zone.id);

      // parent lookup
      const parentGroup = polygonToParentGroupMap[zone.id];

      const baseLevel = parentGroup?.level || null;

      const isLegendMatch =
        legendFilterLevel && baseLevel === legendFilterLevel;

      const isGroupActive =
        highlightedGroup && parentGroup?.id === highlightedGroup.id;

      const isNeutral =
        activeTab === 'groups' &&
        !highlightedGroup &&
        !legendFilterLevel;

      let visualState = '';

      if (isSelected || isSelectedForGrouping) {
        visualState = '';
      } else if (activeTab === 'groups') {
        if (highlightedGroup && isGroupHighlighted) {
          visualState = `active-level-${highlightedGroup.level}`;
        } else if (legendFilterLevel && baseLevel === legendFilterLevel) {
          visualState = `legend-level-${baseLevel}`;
        } else {
          visualState = 'neutral';
        }
      } else {
        visualState = 'neutral';
      }


      return (
        <g key={zone.id || index} className="zone-polygon">
          <polygon
            points={points}
            className={`zone-shape 
              ${activeTab === 'groups' && baseLevel ? `level-${baseLevel}` : ''}
              ${visualState}
              ${isSelected ? 'selected' : ''}
              ${isSelectedForGrouping ? 'grouping-selected' : ''}
            `}
            onClick={(e) => {
              e.stopPropagation();

              const isMulti = e.ctrlKey || e.metaKey;

              if (isGroupingMode) {
                const effectiveLevel = resolveEffectiveGroupLevel();

                // LEVEL 3  select raw zones directly
                if (effectiveLevel === 3) {
                  toggleZoneSelection(zone);
                  return;
                }

                // LEVEL 1 or 2  find correct child group
                const allowedChildLevel = effectiveLevel + 1;

                const matchingGroup = groups.find(g => {
                  if (g.level !== allowedChildLevel) return false;

                  const polygonIds = collectLevel4Descendants(g.id);
                  return polygonIds.includes(zone.id);
                });

                if (matchingGroup) {
                  toggleZoneSelection(matchingGroup);
                }

                return;
              }
              if (isMulti) {
                setSelectedZones(prev => {
                  const exists = prev.some(z => z.id === zone.id);
                  if (exists) return prev.filter(z => z.id !== zone.id);
                  return [...prev, zone];
                });
                setSelectedZone(null);
              } else {
                setSelectedZone(zone);
                setSelectedZones([zone]);
              }

              if (activeTab === 'groups') {
                // Lookup parent group
                const pg = polygonToParentGroupMap[zone.id];
                setHighlightedGroup(pg || null);
              } else {
                setHighlightedGroup(null);
              }
            }}

            onDoubleClick={(e) => {
              e.stopPropagation();

              if (activeTab === 'groups') {
                const parentGroup = polygonToParentGroupMap[zone.id];
                if (parentGroup) {
                  startEditingGroup(parentGroup);

                  return;
                }
              }

              // Fallback for zone edit
              if (!isGroupingMode) {
                startEditingZone(zone);
              }
            }}
          />
          {/* <text
            x={mapCoordinate(zone.geometry[0][0], true)}
            y={mapCoordinate(zone.geometry[0][1], false) - 10}
            className={`zone-label 
              ${visualState}
              ${isSelected ? 'selected' : ''}
              ${isSelectedForGrouping ? 'grouping-selected' : ''}
            `}
          >
            {zone.name}
          </text> */}
        </g>
      );
    }).filter(Boolean), [
    zones,
    selectedZone,
    selectedZones,
    selectedZonesForGrouping,
    isGroupingMode,
    mapCoordinate,
    highlightedPolygonIds,
    groups,
    activeTab,
    polygonToParentGroupMap,
    legendFilterLevel,
    highlightedGroup,
    editingGroup,
    groupDrawLevel,
    collectLevel4Descendants,
    resolveEffectiveGroupLevel
  ]);

  const currentPolygonLines = useMemo(() => {
    if (currentPolygon.length < 2) return [];
    const lines = [];
    for (let i = 0; i < currentPolygon.length - 1; i++) {
      lines.push({
        x1: mapCoordinate(currentPolygon[i][0], true),
        y1: mapCoordinate(currentPolygon[i][1], false),
        x2: mapCoordinate(currentPolygon[i + 1][0], true),
        y2: mapCoordinate(currentPolygon[i + 1][1], false)
      });
    }
    return lines;
  }, [currentPolygon, mapCoordinate]);

  const shapePreview = useMemo(() => {
    if (!isDrawingShape || !shapeStart || !shapeEnd) return null;
    const polygon = createShapePolygon(shapeStart, shapeEnd, drawingMode);
    const points = polygon.map(([x, y]) => `${mapCoordinate(x, true)},${mapCoordinate(y, false)}`).join(' ');
    return <polygon points={points} className="shape-preview" />;
  }, [isDrawingShape, shapeStart, shapeEnd, drawingMode, createShapePolygon, mapCoordinate]);

  // image error handling
  if (imageError) {
    return (
      <div className="floor-plan-loading">
        <div className="loading-error">
          {imageError}
        </div>
      </div>
    );
  }

  if (!imageLoaded) {
    return (
      <div className="floor-plan-loading improved-loading">
        <div className="loading-card">
          <div className="spinner-ring"></div>
          <h3>Loading Floor Plan</h3>
          <div className="loading-progress-bar">
            <div className="loading-progress-animated"></div>
          </div>
        </div>
      </div>
    );
  }

  //UI

  return (
    <div className="dashboard-layout zone-management-page">
      <section className="zone-controls">
        <div className="zone-toolbar">
          {/* Show different controls based on active tab */}
          {activeTab === 'zones' ? (
            <>
              {/* Drawing tools - show when active */}
              {showDrawingTools && !isAutoGridMode && (
                <>
                  <button onClick={cancelDrawing} className="zone-btn zone-btn-secondary" title="Cancel Drawing">
                    Cancel Drawing
                  </button>

                  {/* Drawing tools inline */}
                  <button
                    onClick={() => startDrawing('freestyle')}
                    className={`zone-btn zone-btn-primary ${drawingMode === 'freestyle' ? 'active' : ''}`}
                    title="Draw Freestyle Polygon"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M15.2322 5.23223L18.7677 8.76777M16.7322 3.73223C17.7085 2.75592 19.2914 2.75592 20.2677 3.73223C21.244 4.70854 21.244 6.29146 20.2677 7.26777L6.5 21.0355H3V17.5355L16.7322 3.73223Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Freestyle
                  </button>
                  <button
                    onClick={() => startDrawing('rectangle')}
                    className={`zone-btn zone-btn-primary ${drawingMode === 'rectangle' ? 'active' : ''}`}
                    title="Draw Rectangle"
                  >
                    {/* updated rectangle icon: wider rectangle */}
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <rect x="2" y="6" width="20" height="12" rx="2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Rectangle
                  </button>
                  <button
                    onClick={() => startDrawing('square')}
                    className={`zone-btn zone-btn-primary ${drawingMode === 'square' ? 'active' : ''}`}
                    title="Draw Square"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Square
                  </button>
                </>
              )}

              {/* Show Create Zone button only when no drawing tools are active */}
              {/* {!showDrawingTools && !isAutoGridMode && (
                <button onClick={() => setShowDrawingTools(true)} className="zone-btn zone-btn-primary" title="Create Zone">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Create Zone
                </button>
              )} */}

              {isAutoGridMode && (
  <>
    <button
      onClick={cancelDrawing}
      className="zone-btn zone-btn-secondary"
      title="Cancel AutoGrid"
    >
      Cancel AutoGrid
    </button>

    <div className="autogrid-hint-inline">
      Draw area for multiple zones • <b>Shift + Click</b> to create a single zone
    </div>
  </>
)}
              {selectedZone && !showDrawingTools && !isAutoGridMode && (
                <button onClick={() => deleteZone(selectedZone.id)} className="zone-btn zone-btn-danger" title="Delete Selected Zone">
                  Delete Zone
                </button>
              )}

              {!showDrawingTools && !isAutoGridMode && (
                <button
                  disabled={autoGridLoading}
                  onClick={() => {
                    if (autoGridLoading) return;
                    startDrawing('rectangle', { autoGrid: true });
                  }}
                  className="zone-btn zone-btn-secondary"
                  title="Select area for automatic grid zone creation"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <rect x="3" y="3" width="7" height="7" stroke="currentColor" strokeWidth="2" rx="1" />
                    <rect x="14" y="3" width="7" height="7" stroke="currentColor" strokeWidth="2" rx="1" />
                    <rect x="3" y="14" width="7" height="7" stroke="currentColor" strokeWidth="2" rx="1" />
                    <rect x="14" y="14" width="7" height="7" stroke="currentColor" strokeWidth="2" rx="1" />
                  </svg>
                  {autoGridLoading ? 'Generating…' : 'AutoGrid'}
                </button>
              )}

            </>
          ) : (
            <>
              {/* Group creation controls for groups tab */}
              {!isGroupingMode ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      onClick={() => {
                        setIsGroupingMode(true);
                      }}
                      className="zone-btn zone-btn-primary"
                      title="Create Group"
                      disabled={zones.length < 1}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      Create Group
                    </button>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: '4px' }}>
                      <span style={{ fontSize: '13px', color: '#374151' }}>Draw Level</span>
                      <select
                        className="group-draw-level-select"
                        value={groupDrawLevel}
                        onChange={(e) => setGroupDrawLevel(Number(e.target.value))}
                        title="When drawing to create a group, select which level the group will be"
                        style={{ padding: '6px', borderRadius: '6px' }}
                      >
                        <option value={1}>Level 1 (Select Level 2 groups)</option>
                        <option value={2}>Level 2 (Select Level 3 groups)</option>
                        <option value={3}>Level 3 (Select Level 4 zones)</option>
                      </select>
                    </label>
                  </div>

                  <div className="groups-legend-compact" title="Group Level Colors" style={{ marginLeft: 'auto' }}>
                    <div className="legend-items-compact" style={{ display: 'flex', gap: '8px' }}>
                      <div
                        className={`legend-item-compact ${legendFilterLevel === 1 ? 'active' : ''}`}
                        title="Level 1 - Purple"
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
                        onClick={() => {
                          setHighlightedGroup(null);
                          setLegendFilterLevel(prev => (prev === 1 ? null : 1));
                        }}
                      >
                        <div className="legend-color-compact level-1" />
                        <span className="legend-label-compact">Level 1</span>
                      </div>
                      <div
                        className={`legend-item-compact ${legendFilterLevel === 2 ? 'active' : ''}`}
                        title="Level 2 - Pink"
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
                        onClick={() => setLegendFilterLevel(prev => (prev === 2 ? null : 2))}
                      >
                        <div className="legend-color-compact level-2" />
                        <span className="legend-label-compact">Level 2</span>
                      </div>
                      <div
                        className={`legend-item-compact ${legendFilterLevel === 3 ? 'active' : ''}`}
                        title="Level 3 - White"
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
                        onClick={() => setLegendFilterLevel(prev => (prev === 3 ? null : 3))}
                      >
                        <div className="legend-color-compact level-3" />
                        <span className="legend-label-compact">Level 3</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="drawing-tools" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      onClick={() => startDrawing('freestyle', { level: groupDrawLevel })}
                      className={`zone-btn zone-btn-primary ${drawingMode === 'freestyle' ? 'active' : ''}`}
                      title="Draw Freestyle Polygon to Select Zones/Groups"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M15.2322 5.23223L18.7677 8.76777M16.7322 3.73223C17.7085 2.75592 19.2914 2.75592 20.2677 3.73223C21.244 4.70854 21.244 6.29146 20.2677 7.26777L6.5 21.0355H3V17.5355L16.7322 3.73223Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    <button
                      onClick={() => startDrawing('rectangle', { level: groupDrawLevel })}
                      className={`zone-btn zone-btn-primary ${drawingMode === 'rectangle' ? 'active' : ''}`}
                      title="Draw Rectangle to Select Zones/Groups"
                    >
                      {/* updated rectangle icon */}
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="2" y="6" width="20" height="12" rx="2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    <button
                      onClick={() => startDrawing('square', { level: groupDrawLevel })}
                      className={`zone-btn zone-btn-primary ${drawingMode === 'square' ? 'active' : ''}`}
                      title="Draw Square to Select Zones/Groups"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: '8px' }}>
                      <span style={{ fontSize: '13px', color: '#374151' }}>Draw Level</span>
                      <select
                        className="group-draw-level-select"
                        value={groupDrawLevel}
                        onChange={(e) => setGroupDrawLevel(Number(e.target.value))}
                        title="When drawing to create a group, select which level the group will be"
                        style={{ padding: '6px', borderRadius: '6px' }}
                      >
                        <option value={1}>Level 1 (contains Level 2)</option>
                        <option value={2}>Level 2 (contains Level 3)</option>
                        <option value={3}>Level 3 (contains zones)</option>
                      </select>
                    </label>
                  </div>

                  <div className="grouping-controls" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span style={{ fontWeight: 'bold' }}>{editingGroup ? 'Update Group' : 'Create Group'}</span>
                    <button
                      className="zone-btn zone-btn-secondary"
                      style={{
                        background: selectedZonesForGrouping.length > 0 ? '#22c55e' : '#6b7280',
                        color: 'white',
                        cursor: selectedZonesForGrouping.length > 0 ? 'pointer' : 'default'
                      }}
                      disabled={selectedZonesForGrouping.length === 0}
                    >
                      {selectedZonesForGrouping.length} Selected
                    </button>
                    <button onClick={() => setShowGroupNamePopup(true)} className="zone-btn zone-btn-success" disabled={selectedZonesForGrouping.length < 1}>
                      {editingGroup ? 'Update Group' : 'Create Group'}
                    </button>
                    <button
                      onClick={() => {
                        setShowGroupNamePopup(false);
                        setEditingGroup(null);
                        setGroupName('');
                        setSelectedZonesForGrouping([]);
                        setIsGroupingMode(false);
                        resetDrawingState();
                      }}
                      className="zone-btn zone-btn-cancel"
                    >
                      Cancel
                    </button>

                  </div>
                </>
              )}
            </>
          )}
        </div>
      </section>

      <main className="dashboard-main">
        <div className="floor-plan-card">
          <div
            className={`floor-plan-image-container ${drawingMode ? (mouseInBounds ? 'cursor-crosshair' : 'cursor-not-allowed') : zoomLevel > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
              }`}
            ref={containerRef}
            onMouseDown={handleMouseDown}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setSelectedZone(null);
                setSelectedZones([]);
                setHighlightedGroup(null);
              }
            }}
          >
            <div className="floor-plan-content" style={{ transform: `scale(${zoomLevel}) translate(${panOffset.x / zoomLevel}px, ${panOffset.y / zoomLevel}px)` }}>
              <img ref={imageRef} src={imagePath} alt="Floor Plan" className="floor-plan-image" onClick={handleImageClick} />
              <svg ref={svgRef} className="floor-plan-overlay" onClick={handleSvgClick}>
                {renderedPolygons}
                {shapePreview}

                {autoGridLines}

                {/* AutoGrid Area Visualization */}
                {autoGridArea && (
                  <g className="autogrid-area">
                    <polygon
                      points={autoGridArea.map(([x, y]) => `${mapCoordinate(x, true)},${mapCoordinate(y, false)}`).join(' ')}
                      className="autogrid-area-shape"
                    />
                    <text
                      x={mapCoordinate(autoGridArea[0][0], true)}
                      y={mapCoordinate(autoGridArea[0][1], false) - 15}
                      className="autogrid-area-label"
                    >
                      AutoGrid Area ({autoGridEstimate.zones} zones)
                    </text>
                  </g>
                )}

                {currentPolygon.length > 0 && (
                  <g className="current-polygon">
                    {currentPolygonLines.map((line, index) => (
                      <line key={index} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} className="polygon-line" />
                    ))}

                    {currentPolygon.map(([x, y], index) => (
                      <circle key={index} cx={mapCoordinate(x, true)} cy={mapCoordinate(y, false)} r="4" className="polygon-point" />
                    ))}

                    {currentPolygon.length >= 3 && (
                      <g className="start-point-clickable">
                        {/* Larger clickable area for easier closing */}
                        <circle
                          cx={mapCoordinate(currentPolygon[0][0], true)}
                          cy={mapCoordinate(currentPolygon[0][1], false)}
                          r="20"
                          className="start-point-hitbox"
                          style={{ fill: 'transparent', cursor: 'pointer', pointerEvents: 'auto' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCompleteFreestylePolygon();
                          }}
                        />
                        {/* Visual indicator */}
                        <circle
                          cx={mapCoordinate(currentPolygon[0][0], true)}
                          cy={mapCoordinate(currentPolygon[0][1], false)}
                          r="12"
                          className="start-point-indicator"
                          style={{ pointerEvents: 'none' }}
                        />
                      </g>
                    )}
                  </g>
                )}
              </svg>
            </div>
          </div>

          <ZoneGroupPanel
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            zones={zones}
            groups={groups}
            selectedZone={selectedZone}
            setSelectedZone={setSelectedZone}
            highlightedGroup={highlightedGroup}
            setHighlightedGroup={setHighlightedGroup}
            calculatePolygonArea={calculatePolygonArea}
            calculatePolygonPerimeter={calculatePolygonPerimeter}
            collectLevel4Descendants={collectLevel4Descendants}
            isGroupingMode={isGroupingMode}
            setIsGroupingMode={setIsGroupingMode}
            setSelectedZonesForGrouping={setSelectedZonesForGrouping}
            setEditingGroup={setEditingGroup}
            resetDrawingState={resetDrawingState}
            startEditingZone={startEditingZone}
            deleteZone={deleteZone}
            legendFilterLevel={legendFilterLevel}
            startEditingGroup={startEditingGroup}
            setShowGroupNamePopup={setShowGroupNamePopup}
            zoneGroupService={zoneGroupService}
            showSuccess={showSuccess}
            refreshZones={refreshZones}
            imageDimensions={imageDimensions}
            zone_grid_lines_ft={zone_grid_lines_ft}
            GRID_SIZE_PX={GRID_SIZE_PX}
            drawingMode={drawingMode}
            isAutoGridMode={isAutoGridMode}
            currentPolygon={currentPolygon}
            autoGridArea={autoGridArea}
            autoGridEstimate={autoGridEstimate}
            handleZoomOut={handleZoomOut}
            handleZoomIn={handleZoomIn}
            handleResetZoom={handleResetZoom}
            zoomLevel={zoomLevel}
          />
          {autoGridLoading && (
            <AutoGridLoader
              autoGridProgress={autoGridProgress}
            />
          )}

        </div>
      </main>

      {/* Name / draw popup */}
      {showNamePopup && (
        <ZoneNamePopup
          editMode={editMode}
          editingZone={editingZone}
          zoneName={zoneName}
          setZoneName={setZoneName}
          setDrawingMode={setDrawingMode}
          setCurrentPolygon={setCurrentPolygon}
          setIsDrawingShape={setIsDrawingShape}
          setShapeStart={setShapeStart}
          setShapeEnd={setShapeEnd}
          handleNameSubmit={handleNameSubmit}
          handleNameCancel={handleNameCancel}
          handleGeometryEditCancel={handleGeometryEditCancel}
          setShowNamePopup={setShowNamePopup}
        />
      )}

      {/* Edit popup */}
      {showEditPopup && (
        <ZoneEditPopup
          editingZone={editingZone}
          zoneName={zoneName}
          setZoneName={setZoneName}
          handleEditSubmit={handleEditSubmit}
          handleEditCancel={handleEditCancel}
          handleRedrawGeometry={handleRedrawGeometry}
          deleteZone={deleteZone}
          setShowEditPopup={setShowEditPopup}
          setEditingZone={setEditingZone}
        />
      )}

      {/* Group create/edit popup */}
      {showGroupNamePopup && (
        <GroupNamePopup
          editingGroup={editingGroup}
          groupName={groupName}
          setGroupName={setGroupName}
          groupLevel={groupLevel}
          setGroupLevel={setGroupLevel}
          groupDrawLevel={groupDrawLevel}
          setGroupDrawLevel={setGroupDrawLevel}
          selectedZonesForGrouping={selectedZonesForGrouping}
          setShowGroupNamePopup={setShowGroupNamePopup}
          setEditingGroup={setEditingGroup}
          setSelectedZonesForGrouping={setSelectedZonesForGrouping}
          setIsGroupingMode={setIsGroupingMode}
          resetDrawingState={resetDrawingState}
          handleUpdateGroup={handleUpdateGroup}
          handleCreateGroup={handleCreateGroup}
          refreshZones={refreshZones}
        />
      )}

      {/* AutoGrid Popup */}
      <AutoGridPopup
        isOpen={showAutoGridPopup}
        onClose={handleAutoGridCancel}
        onConfirm={handleAutoGridConfirm}
        autoGridArea={autoGridArea}
        estimatedCount={autoGridEstimate.zones}
        skippedCount={autoGridEstimate.skipped}
      />
    </div>
  );
};

export default ZoneManagement;