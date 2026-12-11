import Link from 'next/link';
import { HeroIcon } from '@components/ui/hero-icon';
import { GroupBadge } from './group-badge';
import type { Group } from '@lib/types/group';

export function GroupCard({ group }: { group: Group }): JSX.Element {
  const count = group.members.length;

  return (
    <Link href={`/groups/${group.id}`}>
      <a
        className='accent-tab hover-animation flex items-center gap-3 px-4 py-3
                   hover:bg-light-primary/5 dark:hover:bg-dark-primary/5'
      >
        <GroupBadge name={group.name} size='md' />
        <div className='min-w-0 flex-1'>
          <p className='truncate font-bold'>{group.name}</p>
          <p className='flex items-center gap-1 text-sm text-light-secondary dark:text-dark-secondary'>
            <HeroIcon
              className='h-4 w-4'
              iconName={group.privacy === 'private' ? 'LockClosedIcon' : 'GlobeAltIcon'}
            />
            {group.privacy === 'private' ? 'Private' : 'Public'} group ·{' '}
            {count} {count === 1 ? 'member' : 'members'}
          </p>
          {group.description && (
            <p className='truncate text-sm text-light-secondary dark:text-dark-secondary'>
              {group.description}
            </p>
          )}
        </div>
      </a>
    </Link>
  );
}
