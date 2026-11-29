import type { CollisionDetection, DroppableContainer } from '@dnd-kit/core'

/**
 * The drop target is what is under the pointer, not what the dragged card touches. With the size of the card
 * (the default of dnd-kit), a balloon held in the bank near "Em foco" already counted as over a slot: the
 * balloon left the bank and "Em foco" scrolled. The page decides what is under the pointer (`elementsFromPoint`),
 * so a slot scrolled out of view or covered by the top of "Em foco" never counts. Nested targets: the inner one.
 */
export const pointerDropTarget: CollisionDetection = ({ pointerCoordinates, droppableContainers }) => {
  if (!pointerCoordinates) return []
  const byNode = new Map<Element, DroppableContainer>()
  for (const container of droppableContainers) {
    const node = container.node.current
    if (node && !container.disabled) byNode.set(node, container)
  }
  for (const element of document.elementsFromPoint(pointerCoordinates.x, pointerCoordinates.y)) {
    for (let node: Element | null = element; node; node = node.parentElement) {
      const container = byNode.get(node)
      if (container) return [{ id: container.id, data: { droppableContainer: container, value: 0 } }]
    }
  }
  return []
}

// Where the pointer is during the drag (one drag at a time). Set when it starts, followed until the pointer is up.
let dragPointer: { x: number; y: number } | null = null
let stopTracking: (() => void) | null = null

/** Follows the pointer from the start of a drag until it is released. */
export function trackDragPointer(start: Event) {
  stopTracking?.()
  dragPointer = start instanceof MouseEvent ? { x: start.clientX, y: start.clientY } : null
  const follow = (event: PointerEvent) => {
    dragPointer = { x: event.clientX, y: event.clientY }
  }
  const stop = () => {
    window.removeEventListener('pointermove', follow, true)
    window.removeEventListener('pointerup', stop, true)
    window.removeEventListener('pointercancel', stop, true)
    dragPointer = null
    stopTracking = null
  }
  window.addEventListener('pointermove', follow, { capture: true, passive: true })
  window.addEventListener('pointerup', stop, true)
  window.addEventListener('pointercancel', stop, true)
  stopTracking = stop
}

/**
 * Auto scroll while dragging only for the area under the pointer. dnd-kit scrolls a list when the pointer is near
 * its top or bottom, even with the pointer far to the side of it (over the bank): "Em foco" scrolled by itself.
 */
export function scrollsUnderPointer(element: Element) {
  if (!dragPointer) return false
  const rect = element.getBoundingClientRect()
  const { x, y } = dragPointer
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
}
