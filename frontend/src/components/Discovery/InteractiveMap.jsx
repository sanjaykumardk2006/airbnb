import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatMoney } from '../../utils/currency';
import { SmartImage } from '../common/SmartImage';
import { CloseIcon, HeartIcon, MinusIcon, PlusIcon, StarIcon } from '../icons/AirbnbIcons';

const TILE_SIZE = 256;
const MIN_ZOOM = 4;
const MAX_ZOOM = 15;

function lonToWorldX(lon, zoom) {
  return ((lon + 180) / 360) * TILE_SIZE * 2 ** zoom;
}

function latToWorldY(lat, zoom) {
  const clamped = Math.max(-85, Math.min(85, lat));
  const rad = (clamped * Math.PI) / 180;
  const n = Math.log(Math.tan(Math.PI / 4 + rad / 2));
  return ((1 - n / Math.PI) / 2) * TILE_SIZE * 2 ** zoom;
}

function worldXToLon(x, zoom) {
  return (x / (TILE_SIZE * 2 ** zoom)) * 360 - 180;
}

function worldYToLat(y, zoom) {
  const n = Math.PI - (2 * Math.PI * y) / (TILE_SIZE * 2 ** zoom);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

function computeInitialViewport(items) {
  const valid = items.filter((i) => i.coords && Number.isFinite(i.coords.lat));
  if (valid.length === 0) {
    return { lat: 21.1458, lng: 78.0882, zoom: 5 };
  }
  if (valid.length === 1) {
    return { lat: valid[0].coords.lat, lng: valid[0].coords.lng, zoom: 13 };
  }

  let minLat = 90;
  let maxLat = -90;
  let minLng = 180;
  let maxLng = -180;

  for (const item of valid) {
    minLat = Math.min(minLat, item.coords.lat);
    maxLat = Math.max(maxLat, item.coords.lat);
    minLng = Math.min(minLng, item.coords.lng);
    maxLng = Math.max(maxLng, item.coords.lng);
  }

  const lat = (minLat + maxLat) / 2;
  const lng = (minLng + maxLng) / 2;
  const span = Math.max(maxLat - minLat, maxLng - minLng);

  let zoom;
  if (span > 12) zoom = 5;
  else if (span > 5) zoom = 6;
  else if (span > 2) zoom = 8;
  else if (span > 0.6) zoom = 10;
  else if (span > 0.2) zoom = 11;
  else if (span > 0.08) zoom = 12;
  else zoom = 13;

  return { lat, lng, zoom };
}

function MapTile({ tx, ty, zoom, left, top }) {
  const [srcIdx, setSrcIdx] = useState(0);
  const sub = ['a', 'b', 'c'][Math.abs(tx + ty) % 3];
  const urls = [
    `https://${sub}.basemaps.cartocdn.com/rastertiles/voyager/${zoom}/${tx}/${ty}.png`,
    `https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`,
  ];

  if (srcIdx >= urls.length) return null;

  return (
    <img
      src={urls[srcIdx]}
      alt=""
      draggable={false}
      onError={() => setSrcIdx((i) => i + 1)}
      style={{
        position: 'absolute',
        left,
        top,
        width: TILE_SIZE,
        height: TILE_SIZE,
        userSelect: 'none',
        pointerEvents: 'none',
      }}
    />
  );
}

function clusterMarkers(items, zoom) {
  if (!items || items.length === 0) return [];
  if (zoom >= 12) return items; // Show individual markers when zoomed in

  const clusters = [];
  const used = new Set();

  for (let i = 0; i < items.length; i++) {
    if (used.has(i)) continue;
    const item1 = items[i];
    if (!item1.coords) continue;

    let count = 1;
    let latSum = item1.coords.lat;
    let lngSum = item1.coords.lng;

    for (let j = i + 1; j < items.length; j++) {
      if (used.has(j)) continue;
      const item2 = items[j];
      if (!item2.coords) continue;

      const latDiff = Math.abs(item1.coords.lat - item2.coords.lat);
      const lngDiff = Math.abs(item1.coords.lng - item2.coords.lng);
      // Cluster if within ~200px at this zoom level (approximate)
      if (latDiff < 0.02 && lngDiff < 0.02) {
        count++;
        latSum += item2.coords.lat;
        lngSum += item2.coords.lng;
        used.add(j);
      }
    }
    used.add(i);

    clusters.push({
      id: `cluster-${i}`,
      coords: { lat: latSum / count, lng: lngSum / count },
      pricePerNight:
        items.filter((it) => it.id !== item1.id && it.pricePerNight).reduce((sum, it) => sum + it.pricePerNight, 0) / count || 0,
      listingCount: count,
    });
  }

  // Add remaining unclustered items
  for (let i = 0; i < items.length; i++) {
    if (!used.has(i)) {
      const item = items[i];
      if (item.coords) {
        clusters.push({
          id: `item-${item.id}`,
          coords: item.coords,
          pricePerNight: item.pricePerNight,
          listingCount: 1,
        });
      }
    }
  }

  return clusters;
}

export function InteractiveMap({
  items,
  allPoolItems,
  currency,
  hoveredId,
  onHoverId,
  savedIds,
  onToggleSave,
  onSelectListing,
  locationLabel,
  onBoundsFilter,
  boundsActive,
  onClearBounds,
  viewportSummary,
}) {
  const boxRef = useRef(null);
  const [size, setSize] = useState({ width: 640, height: 640 });
  const poolItems = allPoolItems || items;
  const poolKey = `${locationLabel || 'all'}-${poolItems.length}`;
  const initialVp = useMemo(() => computeInitialViewport(poolItems), [poolItems]);

  const [overrideVp, setOverrideVp] = useState(null);
  const [pinnedId, setPinnedId] = useState(null);
  const [searchAsMove, setSearchAsMove] = useState(true);
  const [pendingBounds, setPendingBounds] = useState(null);
  const dragRef = useRef(null);

  const viewport = overrideVp && overrideVp.key === poolKey ? overrideVp.vp : initialVp;

  const updateViewport = useCallback(
    (updater) => {
      setOverrideVp((prev) => {
        const current = prev && prev.key === poolKey ? prev.vp : initialVp;
        const nextVp = typeof updater === 'function' ? updater(current) : updater;
        return { key: poolKey, vp: nextVp };
      });
    },
    [poolKey, initialVp]
  );

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const sync = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const calcBounds = useCallback(
    (vp) => {
      const cx = lonToWorldX(vp.lng, vp.zoom);
      const cy = latToWorldY(vp.lat, vp.zoom);
      const halfW = size.width / 2;
      const halfH = size.height / 2;
      return {
        west: worldXToLon(cx - halfW, vp.zoom),
        east: worldXToLon(cx + halfW, vp.zoom),
        north: worldYToLat(cy - halfH, vp.zoom),
        south: worldYToLat(cy + halfH, vp.zoom),
      };
    },
    [size.width, size.height]
  );

  const commitViewportChange = useCallback(
    (nextVp) => {
      const b = calcBounds(nextVp);
      if (searchAsMove && onBoundsFilter) {
        onBoundsFilter(b);
        setPendingBounds(null);
      } else {
        setPendingBounds(b);
      }
    },
    [calcBounds, searchAsMove, onBoundsFilter]
  );

  function handlePointerDown(e) {
    if (e.target.closest('button, label, .ab-map-preview-card')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startCx: lonToWorldX(viewport.lng, viewport.zoom),
      startCy: latToWorldY(viewport.lat, viewport.zoom),
      moved: false,
    };
  }

  function handlePointerMove(e) {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      dragRef.current.moved = true;
    }
    const nextLng = worldXToLon(dragRef.current.startCx - dx, viewport.zoom);
    const nextLat = Math.max(-80, Math.min(80, worldYToLat(dragRef.current.startCy - dy, viewport.zoom)));
    updateViewport((prev) => ({ ...prev, lat: nextLat, lng: nextLng }));
  }

  function handlePointerUp() {
    if (!dragRef.current) return;
    const wasDragged = dragRef.current.moved;
    dragRef.current = null;
    if (wasDragged) {
      commitViewportChange(viewport);
    } else {
      setPinnedId(null);
    }
  }

  function stepZoom(delta) {
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, viewport.zoom + delta));
    if (nextZoom === viewport.zoom) return;
    const nextVp = { ...viewport, zoom: nextZoom };
    updateViewport(nextVp);
    commitViewportChange(nextVp);
  }

  // Compute visible map tiles
  const cx = lonToWorldX(viewport.lng, viewport.zoom);
  const cy = latToWorldY(viewport.lat, viewport.zoom);
  const topLeftX = cx - size.width / 2;
  const topLeftY = cy - size.height / 2;

  const minTileX = Math.floor(topLeftX / TILE_SIZE);
  const maxTileX = Math.floor((topLeftX + size.width) / TILE_SIZE);
  const minTileY = Math.floor(topLeftY / TILE_SIZE);
  const maxTileY = Math.floor((topLeftY + size.height) / TILE_SIZE);
  const tileCount = 2 ** viewport.zoom;

  const tiles = [];
  for (let ty = minTileY; ty <= maxTileY; ty += 1) {
    if (ty < 0 || ty >= tileCount) continue;
    for (let tx = minTileX; tx <= maxTileX; tx += 1) {
      const wrappedTx = ((tx % tileCount) + tileCount) % tileCount;
      tiles.push({
        key: `${viewport.zoom}-${tx}-${ty}`,
        tx: wrappedTx,
        ty,
        left: tx * TILE_SIZE - topLeftX,
        top: ty * TILE_SIZE - topLeftY,
      });
    }
  }

  const markerItems = allPoolItems || items;
  const pinnedItem = markerItems.find((x) => x.id === pinnedId) || null;
  const displayItems = viewport.zoom < 12 ? clusterMarkers(markerItems, viewport.zoom) : markerItems;

  return (
    <div
      ref={boxRef}
      className="ab-map-box"
      aria-label={`Map of ${locationLabel || 'India'}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onWheel={(e) => {
        if (Math.abs(e.deltaY) > 20) {
          stepZoom(e.deltaY < 0 ? 1 : -1);
        }
      }}
    >
      {/* Live Web-Mercator Carto/OSM Tiles */}
      <div className="ab-map-tiles-layer">
        {tiles.map((t) => (
          <MapTile key={t.key} tx={t.tx} ty={t.ty} zoom={viewport.zoom} left={t.left} top={t.top} />
        ))}
      </div>

      {/* Price Marker Pins positioned via real lat/lng */}
      {displayItems.map((item) => {
        if (!item.coords) return null;
        const px = lonToWorldX(item.coords.lng, viewport.zoom) - topLeftX;
        const py = latToWorldY(item.coords.lat, viewport.zoom) - topLeftY;
        if (px < -40 || px > size.width + 40 || py < -30 || py > size.height + 30) {
          return null;
        }
        const isHovered = hoveredId === item.id;
        const isCluster = item.listingCount && item.listingCount > 1;
        const isPinned = pinnedId === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`ab-map-pin tabular-nums ${isHovered ? 'is-hovered' : ''} ${
              isCluster ? 'is-cluster' : ''
            } ${
              isPinned ? 'is-pinned' : ''
            }`}
            style={{ left: `${px}px`, top: `${py}px` }}
            onMouseEnter={() => onHoverId(item.id)}
            onMouseLeave={() => onHoverId(null)}
            onClick={(e) => {
              e.stopPropagation();
              if (isCluster) {
                // Zoom in to see individual markers
                setOverrideVp((prev) => {
                  if (!prev || prev.key !== poolKey) return prev;
                  return { ...prev, vp: { ...item.coords, zoom: 13 } };
                });
              } else {
                setPinnedId(item.id === pinnedId ? null : item.id);
              }
            }}
          >
            {isCluster ? `<span className="ab-map-cluster">${item.listingCount}</span>` : `{formatMoney(item.pricePerNight, currency)}`}
          </button>
        );
      })}

      {/* Top Controls: Search as I move OR Redo search */}
      <div className="ab-map-top-bar">
        {pendingBounds && !searchAsMove ? (
          <button
            type="button"
            className="ab-map-top-pill ab-map-redo-btn"
            onClick={() => {
              if (onBoundsFilter) onBoundsFilter(pendingBounds);
              setPendingBounds(null);
            }}
          >
            Search this area
          </button>
        ) : (
          <label className="ab-map-top-pill ab-map-move-toggle">
            <input
              type="checkbox"
              checked={searchAsMove}
              onChange={(e) => {
                const checked = e.target.checked;
                setSearchAsMove(checked);
                if (checked && onBoundsFilter) {
                  onBoundsFilter(calcBounds(viewport));
                }
              }}
            />
            <span>Search as I move the map</span>
          </label>
        )}

        {viewportSummary && viewportSummary.count > 0 && (
          <span className="ab-map-top-pill tabular-nums" style={{ fontSize: 12, fontWeight: 600 }}>
            Avg {formatMoney(viewportSummary.avgPriceInr, currency)} · {viewportSummary.count} in area
          </span>
        )}

        {boundsActive && (
          <button
            type="button"
            className="ab-map-top-pill"
            onClick={() => {
              if (onClearBounds) onClearBounds();
              setOverrideVp(null);
              setPendingBounds(null);
            }}
          >
            Reset map area
          </button>
        )}
      </div>

      {/* Zoom Controls */}
      <div className="ab-map-zoom-controls">
        <button type="button" aria-label="Zoom in map" onClick={() => stepZoom(1)}>
          <PlusIcon size={15} />
        </button>
        <div className="ab-map-zoom-divider" />
        <button type="button" aria-label="Zoom out map" onClick={() => stepZoom(-1)}>
          <MinusIcon size={15} />
        </button>
      </div>

      {/* Map Attribution */}
      <div className="ab-map-attribution">© OpenStreetMap · CARTO</div>

      {/* Floating Preview Card */}
      {pinnedItem && (
        <div className="ab-map-preview-card" onClick={() => onSelectListing(pinnedItem)}>
          <div className="ab-map-preview-media">
            <SmartImage
              src={pinnedItem.images[0]}
              alt={pinnedItem.title}
              className="ab-map-preview-img"
            />
            <button
              type="button"
              className="ab-map-preview-close"
              aria-label="Close map preview"
              onClick={(e) => {
                e.stopPropagation();
                setPinnedId(null);
              }}
            >
              <CloseIcon size={12} />
            </button>
            <button
              type="button"
              className="ab-map-preview-heart"
              aria-label="Save listing"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSave(pinnedItem.id);
              }}
            >
              <HeartIcon size={18} filled={savedIds.includes(pinnedItem.id)} />
            </button>
          </div>
          <div className="ab-map-preview-info">
            <div className="ab-map-preview-row">
              <strong>{pinnedItem.title}</strong>
              <span className="ab-card-rating tabular-nums">
                <StarIcon size={11} />
                {pinnedItem.rating.toFixed(2)}
              </span>
            </div>
            <div className="ab-card-sub">{pinnedItem.fullTitle}</div>
            <div className="ab-map-preview-price tabular-nums">
              <strong>{formatMoney(pinnedItem.pricePerNight, currency)}</strong>{' '}
              {pinnedItem.priceUnit ? `/ ${pinnedItem.priceUnit}` : 'night'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function MiniLocationMap({ coords, label }) {
  const [zoom, setZoom] = useState(14);
  const lat = coords?.lat || 12.9784;
  const lng = coords?.lng || 77.6408;

  const width = 640;
  const height = 240;
  const cx = lonToWorldX(lng, zoom);
  const cy = latToWorldY(lat, zoom);
  const topLeftX = cx - width / 2;
  const topLeftY = cy - height / 2;

  const minTileX = Math.floor(topLeftX / TILE_SIZE);
  const maxTileX = Math.floor((topLeftX + width) / TILE_SIZE);
  const minTileY = Math.floor(topLeftY / TILE_SIZE);
  const maxTileY = Math.floor((topLeftY + height) / TILE_SIZE);
  const tileCount = 2 ** zoom;

  const tiles = [];
  for (let ty = minTileY; ty <= maxTileY; ty += 1) {
    if (ty < 0 || ty >= tileCount) continue;
    for (let tx = minTileX; tx <= maxTileX; tx += 1) {
      const wrappedTx = ((tx % tileCount) + tileCount) % tileCount;
      tiles.push({
        key: `mini-${zoom}-${tx}-${ty}`,
        tx: wrappedTx,
        ty,
        left: tx * TILE_SIZE - topLeftX,
        top: ty * TILE_SIZE - topLeftY,
      });
    }
  }

  return (
    <div className="ab-detail-minimap" aria-label={`Map showing ${label}`}>
      <div className="ab-map-tiles-layer">
        {tiles.map((t) => (
          <MapTile key={t.key} tx={t.tx} ty={t.ty} zoom={zoom} left={t.left} top={t.top} />
        ))}
      </div>
      <div className="ab-minimap-pulse" title={label}>
        <span>🏠</span>
      </div>
      <div className="ab-map-zoom-controls" style={{ top: 12, right: 12 }}>
        <button type="button" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(16, z + 1))}>
          <PlusIcon size={14} />
        </button>
        <div className="ab-map-zoom-divider" />
        <button type="button" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(11, z - 1))}>
          <MinusIcon size={14} />
        </button>
      </div>
    </div>
  );
}
