import cn from 'clsx';

const colours = [
  'bg-accent-blue',
  'bg-accent-green',
  'bg-accent-orange',
  'bg-accent-pink',
  'bg-accent-purple',
  'bg-accent-yellow'
];

function colourFor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return colours[hash % colours.length];
}

/** A coloured square with the group's first letter, used as its picture. */
export function GroupBadge({
  name,
  size
}: {
  name: string;
  size: 'md' | 'lg';
}): JSX.Element {
  return (
    <span
      aria-hidden='true'
      className={cn(
        'flex shrink-0 items-center justify-center rounded-xl font-bold uppercase text-white',
        colourFor(name),
        size === 'lg' ? 'h-20 w-20 text-4xl' : 'h-12 w-12 text-xl'
      )}
    >
      {name.trim().charAt(0) || '#'}
    </span>
  );
}
