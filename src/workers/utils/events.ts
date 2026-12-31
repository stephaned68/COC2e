// src/workers/utils/events.ts

export function eventList(eventName: string, attributes: string[], joinChar: string = ''): string | string[] {
  const result = attributes.map(attr => `${eventName}:${ attr.toLowerCase() }`);
  return joinChar !== "" ? result.join(joinChar) : result;
}

export function changeEvent(attributes: string[], section: string = ''): string {
  if (section !== '')
    attributes = attributes.map(attr => `repeating_${section}:${attr}`);
  return eventList('change', attributes, ' ') as string;
}

export function clickedEvent(buttons: string[], section: string = ''): string {
  if (section !== '')
    buttons = buttons.map(attr => `repeating_${section}:${attr}`);
  return eventList('clicked', buttons, ' ') as string;
}

export function repeatEvents(
  section: string,
  attributes: string[] = [],
  withRemove: boolean = true,
  withReorder: boolean = false
): string {
  let change = '';
  if (attributes.length > 0)
    change = changeEvent(attributes, section);
  else
    change = `change:repeating_${section}`;
  const remove = withRemove ? ` remove:repeating_${section}` : '';
  const reorder = withReorder ? ` change:_reporder:${section}` : '';
  return `${change}${remove}${reorder}`;
}