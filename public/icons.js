const shapes = {
  home:'<path d="m3 10 9-8 9 8v10a2 2 0 0 1-2 2h-4v-8H9v8H5a2 2 0 0 1-2-2Z"/>',
  share:'<path d="M12 15V2m-5 5 5-5 5 5M7 10H4v11h16V10h-3"/>',
  install:'<path d="M12 3v12l-5-5m5 5 5-5M3 15v6h18v-6"/>',
  search:'<circle cx="10.7" cy="10.7" r="7.6"/><path d="m16.5 16.5 5 5"/>',
  heart:'<path d="M20.6 5.7a5.6 5.6 0 0 0-8 0l-.6.7-.7-.7a5.6 5.6 0 1 0-8 8L12 22l8.6-8.3a5.6 5.6 0 0 0 0-8Z" transform="translate(0 -1)"/>',
  chat:'<path d="M21.8 11.5c0 5-4.4 9-9.8 9-1.5 0-3-.3-4.3-.9L2.5 21l1.4-4.6A8.6 8.6 0 0 1 2.2 11.5c0-5 4.4-9 9.8-9s9.8 4 9.8 9Z"/><path stroke-width="2.5" d="M8 11.6h0m4 0h0m4 0h0"/>',
  bag:'<path d="M4 7h16l1 13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2L4 7Z"/><path d="M8 9V6a4 4 0 1 1 8 0v3"/>',
  user:'<circle cx="12" cy="7.5" r="4.5"/><path d="M3.8 21a8.4 7 0 0 1 16.4 0"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',
  minus:'<path d="M5 12h14"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  left:'<path d="m15 18-6-6 6-6"/>',
  right:'<path d="m9 18 6-6-6-6"/>',
  arrow:'<path d="M3 12h17m-7-7 7 7-7 7"/>',
  back:'<path d="M21 12H4m7-7-7 7 7 7"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  filter:'<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
  map:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.75"/>',
  send:'<path d="M21 3 9 15M21 3l-6 18-5-7-7-5Z"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7"/>',
  camera:'<path d="M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/>',
  box:'<path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5"/>',
  card:'<rect x="2" y="4.5" width="20" height="15" rx="2"/><path d="M2 10h20M6 15h4"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .8c0 1.8-2.5 2.2-2.5 3.8"/><path stroke-width="2.4" d="M12 17.2h0"/>',
  logout:'<path d="M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5"/>'
}
export function icon(name) {
  return `<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round">${shapes[name]}</svg>`
}

const illustrations = [
  '<rect x="7" y="7" width="14" height="14" rx="4"/><rect x="27" y="7" width="14" height="14" rx="4"/><rect x="7" y="27" width="14" height="14" rx="4"/><rect x="27" y="27" width="14" height="14" rx="4"/>',
  '<path d="M19 5h10l9 5 6 22-7 2-5-16 3 24H13l3-24-5 16-7-2 6-22zM19 5l7 12-3 25m6-37-5 8m-7-7 6 12-3 24M5 29l7 2m24 0 7-2M13 38h22M12 10l4 8m20-8-4 8M15 23l17 2M15 26l18 2M19 29l-2 6m12-6 2 6"/>',
  '<path d="M10 23 8 10q0-6 7-6h18q7 0 7 6l-2 13M13 24V13q0-4 4-4h14q4 0 4 4v11M19 10v12m5-12v12m5-12v12M8 25q16-5 32 0v6H8zM9 31l-2 13h4l4-13m24 0 2 13h-4l-4-13M8 27q16-4 32 0"/>',
  '<path d="M15 5h18l-2 4h-1q-3 7 3 10c11 7 6 18-3 22H18C9 37 4 26 15 19q6-3 3-10h-1zM17 9h14m-13 5h12m-16 6q10 3 20 0M11 24q13 3 26 0M11 34q13 4 26 0M18 41l-1 3h14l-1-3M11 26l6 7 7-6 7 6 6-7m-13 5v1m-7-4v1m14-1v1"/>',
  '<path d="M5 5q0 25 19 26Q43 30 43 5M9 5q0 19 15 20Q39 24 39 5M5 10h4m-3 6 5-1m-3 7 5-3m-2 7 6-5m-1 8 4-5m23-14h-4m3 6-5-1m3 7-5-3m2 7-6-5m1 8-4-5M24 28l7 8-7 9-7-9zM24 33l3 3-3 4-3-4z"/>',
  '<path d="M8 17h32l3 25H5zM15 20v-8a9 9 0 1 1 18 0v8M19 17v-5a5 5 0 0 1 10 0v5M8 23h32M6 36h36M8 30l5-5 6 9 5-9 5 9 6-9 6 6m-27-1h0m10 0h0m10 0h0M7 39h34"/>',
  '<path d="M5 13h38M10 13 24 4l14 9M9 13v16l15 9 15-9V13M10 15l14 10 14-10M9 20l15 10 15-10M9 25l15 9 15-9m-30 4v6m5-3v6m5-3v6m5-3v6m5-9v6m5-9v6m5-9v6M18 14l6 5 6-5"/>',
  '<circle cx="24" cy="16" r="11"/><path d="M14 15a6 6 0 1 1 5-9m15 9a6 6 0 1 0-5-9M17 25q-12 4-8 9 3 3 7-1m15-8q12 4 8 9-3 3-7-1M16 25q-4 7 2 13m14-13q4 7-2 13m-10 0q4 2 8 0M20 14h.1m7.9 0h.1M23 18h2l-1 1z"/><ellipse cx="24" cy="20" rx="5" ry="4"/><circle cx="14" cy="39" r="5"/><circle cx="34" cy="39" r="5"/>',
  '<path d="M4 16 29 5l15 8v19L19 44 4 36zM4 16l15 8 25-11M19 24v20M4 22l15 8 25-11M12 16l17-7 7 4-17 7zM8 28l7 4v5l-7-4zM24 32v6l16-8v-6zM29 26v5l5-2v-5"/>'
]
export function categoryIcon(index) {
  return `<svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="${index?1.65:2.5}" stroke-linejoin="round" stroke-linecap="round">${illustrations[index]}</svg>`
}
