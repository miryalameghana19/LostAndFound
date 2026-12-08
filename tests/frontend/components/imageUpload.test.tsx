import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ImageUploadField } from '@/components/ui/ImageUploadField';

function ControlledImageField() {
  const [file, setFile] = useState<File | null>(null);
  return <ImageUploadField file={file} onChange={setFile} />;
}

describe('ImageUploadField Component', () => {
  it('supports image selection, preview rendering, and image removal', async () => {
    const user = userEvent.setup();
    const { container } = render(<ControlledImageField />);

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const pngFile = new File(['mock-png-bytes'], 'headphones.png', { type: 'image/png' });

    await user.upload(input, pngFile);

    expect(screen.getByText('headphones.png')).toBeInTheDocument();
    expect(screen.getByAltText('Preview of headphones.png')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Remove selected image/i }));
    expect(screen.queryByText('headphones.png')).not.toBeInTheDocument();
    expect(screen.getByText(/Click to upload an image/i)).toBeInTheDocument();
  });

  it('rejects unsupported file formats with a clear error message', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const { container } = render(<ControlledImageField />);

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const textFile = new File(['not-an-image'], 'notes.txt', { type: 'text/plain' });

    await user.upload(input, textFile);
    expect(
      screen.getByText(/Unsupported file format\. Please upload a JPG, PNG, WEBP, or GIF image/i)
    ).toBeInTheDocument();
  });
});
