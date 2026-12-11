import { useMemo } from 'react';
import { useModal } from '@lib/hooks/useModal';
import { useAuth } from '@lib/context/auth-context';
import { useConversations } from '@lib/hooks/useConversations';
import { useArrayDocument } from '@lib/hooks/useArrayDocument';
import { usersCollection } from '@lib/firebase/collections';
import { otherParticipant } from '@lib/types/message';
import { HomeLayout, ProtectedLayout } from '@components/layout/common-layout';
import { MainLayout } from '@components/layout/main-layout';
import { SEO } from '@components/common/seo';
import { MainHeader } from '@components/home/main-header';
import { MainContainer } from '@components/home/main-container';
import { ConversationRow } from '@components/message/conversation-row';
import { NewMessageModal } from '@components/message/new-message-modal';
import { Button } from '@components/ui/button';
import { StatsEmpty } from '@components/tweet/stats-empty';
import { Loading } from '@components/ui/loading';
import type { ReactElement, ReactNode } from 'react';
import type { User } from '@lib/types/user';

export default function Messages(): JSX.Element {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const { conversations, loading } = useConversations(userId);
  const { open, openModal, closeModal } = useModal();

  const otherIds = useMemo(
    () => Array.from(new Set((conversations ?? []).map((c) => otherParticipant(c, userId ?? '')))),
    [conversations, userId]
  );

  const { data: others } = useArrayDocument(otherIds, usersCollection, {
    disabled: !otherIds.length
  });

  const othersById = useMemo(() => {
    const map = new Map<string, User>();
    others?.forEach((other) => map.set(other.id, other));
    return map;
  }, [others]);

  const visible = (conversations ?? []).filter((c) => c.lastMessage);

  return (
    <MainContainer>
      <SEO title='Messages / The Alternative' />
      <MainHeader useMobileSidebar title='Messages' className='flex items-center justify-between gap-6'>
        <Button
          className='bg-main-accent px-4 py-1.5 font-bold text-white hover:brightness-90'
          onClick={openModal}
        >
          New message
        </Button>
      </MainHeader>
      <NewMessageModal open={open} closeModal={closeModal} />
      <section>
        {loading && !conversations ? (
          <Loading className='mt-5' />
        ) : !visible.length ? (
          <StatsEmpty
            title='No messages yet'
            description='Press “New message” to write to someone, or use the envelope button on their profile.'
          />
        ) : (
          visible.map((conversation) => (
            <ConversationRow
              conversation={conversation}
              other={othersById.get(otherParticipant(conversation, userId ?? '')) ?? null}
              me={userId ?? ''}
              key={conversation.id}
            />
          ))
        )}
      </section>
    </MainContainer>
  );
}

Messages.getLayout = (page: ReactElement): ReactNode => (
  <ProtectedLayout>
    <MainLayout>
      <HomeLayout>{page}</HomeLayout>
    </MainLayout>
  </ProtectedLayout>
);
