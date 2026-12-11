import { useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useAuth } from '@lib/context/auth-context';
import { uploadImages } from '@lib/firebase/utils';
import { createGroupPost } from '@lib/firebase/groups';
import { getImagesData } from '@lib/validation';
import { MAX_GROUP_POST_LENGTH } from '@lib/types/group';
import { UserAvatar } from '@components/user/user-avatar';
import { Button } from '@components/ui/button';
import { HeroIcon } from '@components/ui/hero-icon';
import type { ChangeEvent, FormEvent } from 'react';
import type { FilesWithId, ImagesPreview } from '@lib/types/file';

export function GroupComposer({ groupId }: { groupId: string }): JSX.Element {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [files, setFiles] = useState<FilesWithId>([]);
  const [previews, setPreviews] = useState<ImagesPreview>([]);
  const [posting, setPosting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const handleFiles = ({ target: { files: picked } }: ChangeEvent<HTMLInputElement>): void => {
    const data = getImagesData(picked, { currentFiles: files.length });
    if (!data) {
      toast.error('Choose up to 4 images');
      return;
    }
    setFiles([...files, ...data.selectedImagesData]);
    setPreviews([...previews, ...data.imagesPreviewData]);
    if (fileInput.current) fileInput.current.value = '';
  };

  const removeImage = (id: string): void => {
    setFiles(files.filter((file) => file.id !== id));
    setPreviews(previews.filter((preview) => preview.id !== id));
  };

  const handleSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!user || posting || (!text.trim() && !files.length)) return;
    setPosting(true);
    try {
      const images = await uploadImages(user.id, files);
      await createGroupPost(groupId, user.id, text, images);
      setText('');
      setFiles([]);
      setPreviews([]);
    } catch {
      toast.error('Your post was not published. Try again.');
    } finally {
      setPosting(false);
    }
  };

  if (!user) return <></>;

  return (
    <form
      className='flex gap-3 border-b border-light-border px-4 py-3 dark:border-dark-border'
      onSubmit={handleSubmit}
    >
      <UserAvatar src={user.photoURL} alt={user.name} />
      <div className='flex flex-1 flex-col gap-2'>
        <label htmlFor='group-post' className='sr-only'>
          Write something to the group
        </label>
        <textarea
          id='group-post'
          className='min-h-[60px] w-full resize-none bg-transparent py-2 text-lg outline-none'
          maxLength={MAX_GROUP_POST_LENGTH}
          placeholder='Write something to the group…'
          value={text}
          onChange={({ target: { value } }): void => setText(value)}
        />
        {!!previews.length && (
          <div className='grid grid-cols-2 gap-2'>
            {previews.map(({ id, src, alt }) => (
              <div key={id} className='relative'>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={alt} className='h-40 w-full rounded-xl object-cover' />
                <button
                  type='button'
                  className='absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white'
                  onClick={(): void => removeImage(id)}
                  aria-label='Remove image'
                >
                  <HeroIcon className='h-4 w-4' iconName='XMarkIcon' />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className='flex items-center justify-between'>
          <Button
            className='accent-tab p-2 text-main-accent hover:bg-main-accent/10'
            onClick={(): void => fileInput.current?.click()}
            disabled={previews.length >= 4}
          >
            <HeroIcon className='h-5 w-5' iconName='PhotoIcon' />
            <span className='sr-only'>Add photos</span>
          </Button>
          <input
            ref={fileInput}
            type='file'
            accept='image/*'
            multiple
            hidden
            onChange={handleFiles}
          />
          <Button
            type='submit'
            className='bg-main-accent px-4 py-1.5 font-bold text-white hover:brightness-90 disabled:brightness-75'
            disabled={!text.trim() && !files.length}
            loading={posting}
          >
            Post
          </Button>
        </div>
      </div>
    </form>
  );
}
