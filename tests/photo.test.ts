import { compressPhoto } from '../src/lib/photo';

// Mock exif-js
vi.mock('exif-js', () => ({
  loadImage: vi.fn(),
  orientImage: vi.fn(),
}));

// Mock URL.createObjectURL
vi.stubGlobal('URL', {
  createObjectURL: vi.fn(() => 'blob:mock-url'),
  revokeObjectURL: vi.fn(),
});

import { loadImage, orientImage } from 'exif-js';

describe('compressPhoto', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('compressPhoto reduces file size and preserves orientation', async () => {
    // Create a mock file
    const originalSize = 1024 * 1024 * 4; // 4MB
    const file = new File(['x'.repeat(originalSize)], 'test.jpg', {
      type: 'image/jpeg',
    });

    // Mock the image loading and orientation
    const mockCanvas = {
      width: 2000,
      height: 1500,
    };
    const mockOrientedCanvas = {
      width: 2000,
      height: 1500,
    };

    (loadImage as any).mockResolvedValue(mockCanvas);
    (orientImage as any).mockResolvedValue(mockOrientedCanvas);

    // Mock document.createElement for canvas
    const originalCreateElement = document.createElement.bind(document);
    document.createElement = vi.fn((tagName: string) => {
      if (tagName === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: vi.fn(() => ({
            drawImage: vi.fn(),
          })),
          toBlob: vi.fn((callback: any) => {
            const compressedBlob = new Blob(['compressed'], { type: 'image/jpeg' });
            callback(compressedBlob);
          }),
        };
      }
      return originalCreateElement(tagName);
    });

    const compressed = await compressPhoto(file);

    expect(compressed.size).toBeLessThan(file.size);
    expect(compressed.type).toBe('image/jpeg');
    expect(loadImage).toHaveBeenCalled();
    expect(orientImage).toHaveBeenCalled();

    // Restore
    document.createElement = originalCreateElement;
  });
});