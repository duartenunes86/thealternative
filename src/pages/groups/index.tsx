import { useMemo } from 'react';
import { useRouter } from 'next/router';
import { query, where, limit } from 'firebase/firestore';
import { toast } from 'react-hot-toast';
import { useAuth } from '@lib/context/auth-context';
import { useModal } from '@lib/hooks/useModal';
import { useCollection } from '@lib/hooks/useCollection';
import { groupsCollection } from '@lib/firebase/collections';
import { createGroup } from '@lib/firebase/groups';
import { HomeLayout, PublicLayout } from '@components/layout/common-layout';
import { MainLayout } from '@components/layout/main-layout';
import { SEO } from '@components/common/seo';
import { MainHeader } from '@components/home/main-header';
import { MainContainer } from '@components/home/main-container';
import { GroupCard } from '@components/group/group-card';
import { GroupFormModal } from '@components/group/group-form-modal';
import { Button } from '@components/ui/button';
import { Loading } from '@components/ui/loading';
import type { ReactElement, ReactNode } from 'react';
import type { Group } from '@lib/types/group';

const newestFirst = (a: Group, b: Group): number =>
  (b.createdAt?.toMillis?.() ?? Date.now()) -
  (a.createdAt?.toMillis?.() ?? Date.now());

export default function Groups(): JSX.Element {
  const { user } = useAuth();
  const router = useRouter();
  const me = user?.id ?? '';
  const { open, openModal, closeModal } = useModal();

  const { data: mine, loading: loadingMine } = useCollection(
    query(
      groupsCollection,
      where('members', 'array-contains', me || '-'),
      limit(200)
    ),
    { allowNull: true, disabled: !me, preserve: true }
  );

  const { data: publicGroups, loading: loadingPublic } = useCollection(
    query(groupsCollection, where('privacy', '==', 'public'), limit(200)),
    { allowNull: true, preserve: true }
  );

  const myGroups = useMemo(() => [...(mine ?? [])].sort(newestFirst), [mine]);

  const discover = useMemo(
    () =>
      (publicGroups ?? [])
        .filter((group) => !group.members.includes(me))
        .sort(
          (a, b) => b.members.length - a.members.length || newestFirst(a, b)
        ),
    [publicGroups, me]
  );

  const handleCreate = async (
    data: Parameters<typeof createGroup>[1]
  ): Promise<void> => {
    const id = await createGroup(me, data);
    toast.success('Group created');
    void router.push(`/groups/${id}`);
  };

  return (
    <MainContainer>
      <SEO
        title='Groups / The Alternative'
        description='Discover and join public groups on The Alternative.'
      />
      <MainHeader
        useMobileSidebar
        title='Groups'
        className='flex items-center justify-between gap-6'
      >
        <Button
          className='bg-main-accent px-4 py-1.5 font-bold text-white hover:brightness-90'
          onClick={me ? openModal : (): void => void router.push('/')}
        >
          {me ? 'Create group' : 'Sign in to create a group'}
        </Button>
      </MainHeader>
      <GroupFormModal
        open={open}
        title='Create a group'
        submitLabel='Create'
        closeModal={closeModal}
        onSubmit={handleCreate}
      />
      {me && (
        <section>
          <h2 className='px-4 pb-1 pt-3 text-xl font-extrabold'>Your groups</h2>
          {loadingMine && !mine ? (
            <Loading className='mt-5' />
          ) : !myGroups.length ? (
            <p className='px-4 pb-3 text-light-secondary dark:text-dark-secondary'>
              You haven’t joined any groups yet. Create one or join one below.
            </p>
          ) : (
            myGroups.map((group) => <GroupCard group={group} key={group.id} />)
          )}
        </section>
      )}
      <section className='border-t border-light-border dark:border-dark-border'>
        <h2 className='px-4 pb-1 pt-3 text-xl font-extrabold'>
          Discover groups
        </h2>
        {loadingPublic && !publicGroups ? (
          <Loading className='mt-5' />
        ) : !discover.length ? (
          <p className='px-4 pb-3 text-light-secondary dark:text-dark-secondary'>
            No other public groups yet.
          </p>
        ) : (
          discover.map((group) => <GroupCard group={group} key={group.id} />)
        )}
      </section>
    </MainContainer>
  );
}

Groups.getLayout = (page: ReactElement): ReactNode => (
  <PublicLayout>
    <MainLayout>
      <HomeLayout>{page}</HomeLayout>
    </MainLayout>
  </PublicLayout>
);
