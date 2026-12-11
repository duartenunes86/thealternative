import { useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import cn from 'clsx';
import { toast } from 'react-hot-toast';
import { doc, query, orderBy, limit } from 'firebase/firestore';
import { useAuth } from '@lib/context/auth-context';
import { useModal } from '@lib/hooks/useModal';
import { useDocument } from '@lib/hooks/useDocument';
import { useCollection } from '@lib/hooks/useCollection';
import { useArrayDocument } from '@lib/hooks/useArrayDocument';
import {
  usersCollection,
  groupsCollection,
  groupPostsCollection,
  groupRequestsCollection
} from '@lib/firebase/collections';
import {
  joinGroup,
  leaveGroup,
  requestToJoin,
  cancelRequest,
  approveRequest,
  removeMember,
  setGroupAdmin,
  updateGroup,
  deleteGroup
} from '@lib/firebase/groups';
import { isGroupAdmin, isGroupMember } from '@lib/types/group';
import { HomeLayout, PublicLayout } from '@components/layout/common-layout';
import { MainLayout } from '@components/layout/main-layout';
import { SEO } from '@components/common/seo';
import { MainHeader } from '@components/home/main-header';
import { MainContainer } from '@components/home/main-container';
import { GroupBadge } from '@components/group/group-badge';
import { GroupComposer } from '@components/group/group-composer';
import { GroupPost } from '@components/group/group-post';
import { GroupFormModal } from '@components/group/group-form-modal';
import { UserAvatar } from '@components/user/user-avatar';
import { Button } from '@components/ui/button';
import { HeroIcon } from '@components/ui/hero-icon';
import { Loading } from '@components/ui/loading';
import type { ReactElement, ReactNode } from 'react';
import type { User } from '@lib/types/user';
import type { GetServerSideProps } from 'next';

type PreviewPost = {
  id: string;
  text: string;
  image: string | null;
  authorName: string;
  authorUsername: string;
  createdAt: string | null;
};

type GroupPreview = {
  name: string;
  description: string;
  privacy: 'public' | 'private';
  memberCount: number;
  /** only for public groups — private posts never leave the server */
  posts: PreviewPost[];
};

/**
 * Rendered on the server so search engines, link previews and logged-out
 * visitors see the group straight away instead of an empty spinner.
 */
export const getServerSideProps: GetServerSideProps<{
  preview: GroupPreview | null;
}> = async ({ params, res }) => {
  res.setHeader(
    'Cache-Control',
    'public, s-maxage=300, stale-while-revalidate=600'
  );

  const id = typeof params?.id === 'string' ? params.id : null;
  if (!id) return { props: { preview: null } };

  try {
    const { adminDb, isAdminConfigured } = await import('@lib/firebase/admin');
    if (!isAdminConfigured()) return { props: { preview: null } };

    const db = adminDb();
    const snapshot = await db.doc(`groups/${id}`).get();
    if (!snapshot.exists) return { props: { preview: null } };

    const data = snapshot.data() as {
      name?: string;
      description?: string;
      privacy?: 'public' | 'private';
      members?: string[];
    };
    const privacy = data.privacy === 'public' ? 'public' : 'private';

    let posts: PreviewPost[] = [];

    if (privacy === 'public') {
      const postDocs = await db
        .collection(`groups/${id}/posts`)
        .orderBy('createdAt', 'desc')
        .limit(20)
        .get();

      const authorIds = Array.from(
        new Set(
          postDocs.docs.map(
            (d) => (d.data() as { createdBy?: string }).createdBy ?? ''
          )
        )
      ).filter(Boolean);

      const authors = new Map<string, { name?: string; username?: string }>();
      if (authorIds.length)
        (
          await db.getAll(
            ...authorIds.map((uid: string) => db.doc(`users/${uid}`))
          )
        ).forEach((u) =>
          authors.set(
            u.id,
            (u.data() ?? {}) as { name?: string; username?: string }
          )
        );

      posts = postDocs.docs.map((d) => {
        const post = d.data() as {
          text?: string;
          images?: { src: string }[] | null;
          createdBy?: string;
          createdAt?: { toDate?: () => Date };
        };
        const author = authors.get(post.createdBy ?? '');
        return {
          id: d.id,
          text: post.text ?? '',
          image: post.images?.[0]?.src ?? null,
          authorName: author?.name ?? 'Someone',
          authorUsername: author?.username ?? '',
          createdAt: post.createdAt?.toDate?.().toISOString() ?? null
        };
      });
    }

    return {
      props: {
        preview: {
          name: data.name ?? 'Group',
          description: data.description ?? '',
          privacy,
          memberCount: data.members?.length ?? 0,
          posts
        }
      }
    };
  } catch {
    // never let a metadata lookup take the page down
    return { props: { preview: null } };
  }
};

/** What crawlers and first paint see before the live Firestore data arrives. */
function GroupPreviewView({ preview }: { preview: GroupPreview }): JSX.Element {
  return (
    <>
      <section className='flex flex-col gap-3 border-b border-light-border px-4 py-4 dark:border-dark-border'>
        <div className='flex items-start gap-4'>
          <GroupBadge name={preview.name} size='lg' />
          <div className='min-w-0 flex-1'>
            <h1 className='break-words text-2xl font-extrabold'>
              {preview.name}
            </h1>
            <p className='text-light-secondary dark:text-dark-secondary'>
              {preview.privacy === 'private' ? 'Private' : 'Public'} group ·{' '}
              {preview.memberCount}{' '}
              {preview.memberCount === 1 ? 'member' : 'members'}
            </p>
          </div>
        </div>
        {preview.description && (
          <p className='whitespace-pre-wrap break-words'>
            {preview.description}
          </p>
        )}
      </section>
      {preview.posts.map((post) => (
        <article
          key={post.id}
          className='border-b border-light-border px-4 py-3 dark:border-dark-border'
        >
          <p className='font-bold'>
            {post.authorUsername ? (
              <Link href={`/user/${post.authorUsername}`}>
                <a className='hover:underline'>{post.authorName}</a>
              </Link>
            ) : (
              post.authorName
            )}
          </p>
          {post.text && (
            <p className='whitespace-pre-wrap break-words'>{post.text}</p>
          )}
          {post.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className='mt-2 max-h-96 w-full rounded-xl border border-light-border object-cover dark:border-dark-border'
              src={post.image}
              alt=''
            />
          )}
        </article>
      ))}
    </>
  );
}

type Tab = 'posts' | 'members' | 'requests';

export default function GroupPage({
  preview
}: {
  preview: GroupPreview | null;
}): JSX.Element {
  const { user, isAdmin: isSiteAdmin } = useAuth();
  const router = useRouter();
  const me = user?.id ?? '';
  const id = typeof router.query.id === 'string' ? router.query.id : '';

  const [tab, setTab] = useState<Tab>('posts');
  const [busy, setBusy] = useState(false);
  const edit = useModal();

  const { data: group, loading } = useDocument(
    doc(groupsCollection, id || '-'),
    {
      allowNull: true,
      disabled: !id
    }
  );

  const member = isGroupMember(group, me);
  const admin = isGroupAdmin(group, me) || isSiteAdmin;
  const canSee =
    !!group && (group.privacy === 'public' || member || isSiteAdmin);

  const { data: posts, loading: loadingPosts } = useCollection(
    query(
      groupPostsCollection(id || '-'),
      orderBy('createdAt', 'desc'),
      limit(100)
    ),
    { includeUser: true, allowNull: true, disabled: !canSee, preserve: true }
  );

  const { data: myRequest } = useDocument(
    doc(groupRequestsCollection(id || '-'), me || '-'),
    {
      allowNull: true,
      disabled: !group || group.privacy !== 'private' || member || !me
    }
  );

  const { data: requests } = useCollection(groupRequestsCollection(id || '-'), {
    allowNull: true,
    disabled: !group || !admin
  });

  const { data: memberUsers } = useArrayDocument(
    group?.members ?? [],
    usersCollection,
    {
      disabled: !group || tab !== 'members'
    }
  );

  const requestIds = useMemo(
    () => (requests ?? []).map((r) => r.id),
    [requests]
  );
  const { data: requestUsers } = useArrayDocument(requestIds, usersCollection, {
    disabled: !requestIds.length || tab !== 'requests'
  });

  const run = async (
    action: () => Promise<void>,
    done?: string
  ): Promise<void> => {
    if (!me) {
      toast('Sign in to take part in this group');
      void router.push('/');
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      await action();
      if (done) toast.success(done);
    } catch {
      toast.error('That didn’t work. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const soleAdmin =
    !!group && group.admins.length === 1 && group.admins[0] === me;

  const handleLeave = (): void => {
    if (soleAdmin && group.members.length > 1) {
      toast.error('Make another member an admin before you leave.');
      setTab('members');
      return;
    }
    if (soleAdmin) {
      toast.error('You are the only member. Delete the group instead.');
      return;
    }
    void run(() => leaveGroup(id, me), 'You left the group');
  };

  const handleDelete = (): void => {
    if (
      !window.confirm(
        `Delete “${
          group?.name ?? 'this group'
        }” and all its posts? This can’t be undone.`
      )
    )
      return;
    void run(async () => {
      await deleteGroup(id);
      void router.push('/groups');
    }, 'Group deleted');
  };

  const previewSEO = preview && (
    <SEO
      title={`${preview.name} / The Alternative`}
      description={
        preview.description ||
        `${preview.name} — a ${preview.privacy} group on The Alternative with ${
          preview.memberCount
        } ${preview.memberCount === 1 ? 'member' : 'members'}.`
      }
      image={preview.posts.find((p) => p.image)?.image ?? undefined}
    />
  );

  if (loading)
    return (
      <MainContainer>
        {previewSEO}
        <MainHeader
          useActionButton
          title={preview?.name ?? 'Groups'}
          action={(): void => void router.push('/groups')}
        />
        {preview ? (
          <GroupPreviewView preview={preview} />
        ) : (
          <Loading className='mt-5' />
        )}
      </MainContainer>
    );

  if (!group)
    return (
      <MainContainer>
        <MainHeader
          useActionButton
          title='Groups'
          action={(): void => void router.push('/groups')}
        />
        <div className='p-8 text-center'>
          <p className='text-3xl font-bold'>This group doesn’t exist</p>
          <Link href='/groups'>
            <a className='text-main-accent hover:underline'>See all groups</a>
          </Link>
        </div>
      </MainContainer>
    );

  const count = group.members.length;

  const tabs: { key: Tab; label: string }[] = [
    { key: 'posts', label: 'Discussion' },
    { key: 'members', label: `Members (${count})` },
    ...(admin && group.privacy === 'private'
      ? [
          {
            key: 'requests' as Tab,
            label: `Requests${requests?.length ? ` (${requests.length})` : ''}`
          }
        ]
      : [])
  ];

  return (
    <MainContainer>
      {previewSEO ?? <SEO title={`${group.name} / The Alternative`} />}
      <MainHeader
        useActionButton
        title={group.name}
        action={(): void => void router.push('/groups')}
      />
      <GroupFormModal
        open={edit.open}
        title='Edit group'
        submitLabel='Save'
        initial={{
          name: group.name,
          description: group.description,
          privacy: group.privacy
        }}
        closeModal={edit.closeModal}
        onSubmit={async (data): Promise<void> => {
          await updateGroup(id, data);
          toast.success('Group updated');
        }}
      />
      <section className='flex flex-col gap-3 border-b border-light-border px-4 py-4 dark:border-dark-border'>
        <div className='flex items-start gap-4'>
          <GroupBadge name={group.name} size='lg' />
          <div className='min-w-0 flex-1'>
            <h2 className='break-words text-2xl font-extrabold'>
              {group.name}
            </h2>
            <p className='flex items-center gap-1 text-light-secondary dark:text-dark-secondary'>
              <HeroIcon
                className='h-4 w-4'
                iconName={
                  group.privacy === 'private'
                    ? 'LockClosedIcon'
                    : 'GlobeAltIcon'
                }
              />
              {group.privacy === 'private' ? 'Private' : 'Public'} group ·{' '}
              {count} {count === 1 ? 'member' : 'members'}
            </p>
          </div>
        </div>
        {group.description && (
          <p className='whitespace-pre-wrap break-words'>{group.description}</p>
        )}
        <div className='flex flex-wrap gap-2'>
          {!me ? (
            <Button
              className='bg-main-accent px-4 py-1.5 font-bold text-white hover:brightness-90'
              onClick={(): void => void router.push('/')}
            >
              Sign in to join
            </Button>
          ) : member ? (
            <Button
              className='border border-light-line-reply px-4 py-1.5 font-bold hover:bg-light-primary/10
                         dark:border-light-secondary dark:hover:bg-dark-primary/10'
              onClick={handleLeave}
              loading={busy}
            >
              Joined · Leave
            </Button>
          ) : group.privacy === 'public' ? (
            <Button
              className='bg-main-accent px-4 py-1.5 font-bold text-white hover:brightness-90'
              onClick={(): void =>
                void run(() => joinGroup(id, me), 'Welcome to the group!')
              }
              loading={busy}
            >
              Join group
            </Button>
          ) : myRequest ? (
            <Button
              className='border border-light-line-reply px-4 py-1.5 font-bold hover:bg-light-primary/10
                         dark:border-light-secondary dark:hover:bg-dark-primary/10'
              onClick={(): void =>
                void run(() => cancelRequest(id, me), 'Request cancelled')
              }
              loading={busy}
            >
              Requested · Cancel
            </Button>
          ) : (
            <Button
              className='bg-main-accent px-4 py-1.5 font-bold text-white hover:brightness-90'
              onClick={(): void =>
                void run(
                  () => requestToJoin(id, me),
                  'Request sent. An admin will let you in.'
                )
              }
              loading={busy}
            >
              Ask to join
            </Button>
          )}
          {admin && (
            <>
              <Button
                className='border border-light-line-reply px-4 py-1.5 font-bold hover:bg-light-primary/10
                           dark:border-light-secondary dark:hover:bg-dark-primary/10'
                onClick={edit.openModal}
              >
                Edit
              </Button>
              <Button
                className='border border-accent-red/50 px-4 py-1.5 font-bold text-accent-red hover:bg-accent-red/10'
                onClick={handleDelete}
              >
                Delete group
              </Button>
            </>
          )}
        </div>
      </section>
      <nav className='flex border-b border-light-border dark:border-dark-border'>
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            type='button'
            className={cn(
              'flex-1 py-3 text-center font-bold hover:bg-light-primary/5 dark:hover:bg-dark-primary/5',
              tab === key
                ? 'border-b-4 border-main-accent'
                : 'text-light-secondary dark:text-dark-secondary'
            )}
            onClick={(): void => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === 'posts' &&
        (!canSee ? (
          <div className='flex flex-col items-center gap-2 p-8 text-center'>
            <HeroIcon className='h-10 w-10' iconName='LockClosedIcon' />
            <p className='text-xl font-bold'>This group is private</p>
            <p className='text-light-secondary dark:text-dark-secondary'>
              Ask to join to see the posts and take part.
            </p>
          </div>
        ) : (
          <>
            {member && <GroupComposer groupId={id} />}
            {loadingPosts && !posts ? (
              <Loading className='mt-5' />
            ) : !posts?.length ? (
              <p className='p-8 text-center text-light-secondary dark:text-dark-secondary'>
                {member
                  ? 'No posts yet. Start the conversation!'
                  : 'No posts yet. Join to start the conversation.'}
              </p>
            ) : (
              posts.map((post) => (
                <GroupPost
                  key={post.id}
                  groupId={id}
                  post={post}
                  isMember={member}
                  isAdmin={admin}
                />
              ))
            )}
          </>
        ))}

      {tab === 'members' && (
        <MemberList
          users={memberUsers}
          groupAdmins={group.admins}
          canManage={admin}
          me={me}
          onToggleAdmin={(uid, makeAdmin): void =>
            void run(
              () => setGroupAdmin(id, uid, makeAdmin),
              makeAdmin ? 'They are now an admin' : 'Admin removed'
            )
          }
          onRemove={(uid): void =>
            void run(() => removeMember(id, uid), 'Removed from the group')
          }
        />
      )}

      {tab === 'requests' && (
        <div>
          {!requestIds.length ? (
            <p className='p-8 text-center text-light-secondary dark:text-dark-secondary'>
              No one is waiting to join.
            </p>
          ) : (
            (requestUsers ?? []).map((person) => (
              <div
                key={person.id}
                className='flex items-center gap-3 px-4 py-3'
              >
                <UserAvatar
                  src={person.photoURL}
                  alt={person.name}
                  username={person.username}
                />
                <div className='min-w-0 flex-1'>
                  <p className='truncate font-bold'>{person.name}</p>
                  <p className='truncate text-sm text-light-secondary dark:text-dark-secondary'>
                    @{person.username}
                  </p>
                </div>
                <Button
                  className='bg-main-accent px-3 py-1 text-sm font-bold text-white hover:brightness-90'
                  onClick={(): void =>
                    void run(() => approveRequest(id, person.id), 'Approved')
                  }
                >
                  Approve
                </Button>
                <Button
                  className='border border-light-line-reply px-3 py-1 text-sm font-bold hover:bg-light-primary/10
                             dark:border-light-secondary'
                  onClick={(): void =>
                    void run(() => cancelRequest(id, person.id), 'Declined')
                  }
                >
                  Decline
                </Button>
              </div>
            ))
          )}
        </div>
      )}
    </MainContainer>
  );
}

function MemberList({
  users,
  groupAdmins,
  canManage,
  me,
  onToggleAdmin,
  onRemove
}: {
  users: User[] | null;
  groupAdmins: string[];
  canManage: boolean;
  me: string;
  onToggleAdmin: (uid: string, makeAdmin: boolean) => void;
  onRemove: (uid: string) => void;
}): JSX.Element {
  if (!users) return <Loading className='mt-5' />;

  const sorted = [...users].sort(
    (a, b) =>
      Number(groupAdmins.includes(b.id)) - Number(groupAdmins.includes(a.id))
  );

  return (
    <div>
      {sorted.map((person) => {
        const personIsAdmin = groupAdmins.includes(person.id);
        return (
          <div key={person.id} className='flex items-center gap-3 px-4 py-3'>
            <UserAvatar
              src={person.photoURL}
              alt={person.name}
              username={person.username}
            />
            <div className='min-w-0 flex-1'>
              <Link href={`/user/${person.username}`}>
                <a className='block truncate font-bold hover:underline'>
                  {person.name}
                </a>
              </Link>
              <p className='truncate text-sm text-light-secondary dark:text-dark-secondary'>
                @{person.username}
                {personIsAdmin && ' · Admin'}
              </p>
            </div>
            {canManage && person.id !== me && (
              <>
                <Button
                  className='border border-light-line-reply px-3 py-1 text-sm font-bold hover:bg-light-primary/10
                             dark:border-light-secondary'
                  onClick={(): void => onToggleAdmin(person.id, !personIsAdmin)}
                >
                  {personIsAdmin ? 'Remove admin' : 'Make admin'}
                </Button>
                <Button
                  className='px-3 py-1 text-sm font-bold text-accent-red hover:bg-accent-red/10'
                  onClick={(): void => onRemove(person.id)}
                >
                  Remove
                </Button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

GroupPage.getLayout = (page: ReactElement): ReactNode => (
  <PublicLayout>
    <MainLayout>
      <HomeLayout>{page}</HomeLayout>
    </MainLayout>
  </PublicLayout>
);
