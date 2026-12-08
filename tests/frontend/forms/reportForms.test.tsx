import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { setStoredToken } from '@/services/apiClient';
import { authService } from '@/services/authService';
import { reportService } from '@/services/reportService';

function setupAuthenticatedRender(route: '/report-lost' | '/report-found') {
  setStoredToken('valid-test-token');
  vi.spyOn(authService, 'getCurrentUser').mockResolvedValue({
    id: 'user-1',
    name: 'Test User',
    email: 'test@example.com',
    role: 'user',
    createdAt: new Date().toISOString()
  });

  return render(
    <MemoryRouter initialEntries={[route]}>
      <ThemeProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('Lost and Found Item Reporting Forms', () => {
  it('validates lost-item steps and submits successfully WITHOUT an image', async () => {
    const user = userEvent.setup();
    const createLostSpy = vi.spyOn(reportService, 'createLostItem').mockResolvedValue({
      _id: 'lost-123',
      userId: 'user-1',
      reportType: 'lost',
      itemName: 'Matte Black Headphones',
      category: 'Electronics',
      description: 'Left on library 3rd floor desk inside charcoal case.',
      dateReported: '2026-12-06',
      location: 'Central Library',
      distinctiveCharacteristics: ['Cyan sticker inside earcup'],
      status: 'open',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    setupAuthenticatedRender('/report-lost');

    // Step 1 validation check (wait for AuthContext session restoration)
    await user.click(await screen.findByRole('button', { name: /Next Step/i }));
    expect(screen.getByText(/Item name must be at least 2 characters/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Please provide at least 10 characters describing the item/i)
    ).toBeInTheDocument();

    // Fill Step 1
    await user.type(screen.getByLabelText(/Item Name/i), 'Matte Black Headphones');
    await user.type(
      screen.getByLabelText(/Item Description/i),
      'Left on library 3rd floor desk inside charcoal case.'
    );
    await user.click(screen.getByRole('button', { name: /Next Step/i }));

    // Step 2 validation check
    await user.click(screen.getByRole('button', { name: /Next Step/i }));
    expect(screen.getByText(/Date lost is required/i)).toBeInTheDocument();
    expect(screen.getByText(/Location lost is required/i)).toBeInTheDocument();

    // Fill Step 2
    await user.type(screen.getByLabelText(/Date Lost/i), '2026-12-06');
    await user.type(screen.getByLabelText(/Location Lost/i), 'Central Library');
    await user.click(screen.getByRole('button', { name: /Next Step/i }));

    // Step 3: Add clue WITHOUT uploading any photograph
    await user.type(
      screen.getByLabelText(/Distinctive Characteristics/i),
      'Cyan sticker inside earcup'
    );
    await user.click(screen.getByRole('button', { name: /^Add$/i }));
    await user.click(screen.getByRole('button', { name: /Next Step/i }));

    // Step 4: Review shows no photograph attached, then submit
    expect(screen.getByText(/None attached \(text-only report\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Submit Lost Report/i }));

    await waitFor(() => {
      expect(createLostSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          itemName: 'Matte Black Headphones',
          location: 'Central Library',
          imageFile: null
        })
      );
    });
    expect(await screen.findByText(/Lost Item Report Saved/i)).toBeInTheDocument();
  });

  it('validates found-item form and submits successfully WITHOUT an image', async () => {
    const user = userEvent.setup();
    const createFoundSpy = vi.spyOn(reportService, 'createFoundItem').mockResolvedValue({
      _id: 'found-456',
      userId: 'user-1',
      reportType: 'found',
      itemName: 'Silver Keychain',
      category: 'Wallet & Keys',
      description: 'Found near Metro North ticket gate with two brass keys.',
      dateReported: '2026-12-06',
      location: 'Metro North Gate',
      distinctiveCharacteristics: [],
      status: 'open',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    setupAuthenticatedRender('/report-found');

    await user.click(await screen.findByRole('button', { name: /Review Submission/i }));
    expect(screen.getByText(/Item name must be at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/Date found is required/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Item Name/i), 'Silver Keychain');
    await user.selectOptions(screen.getByLabelText(/Category/i), 'Wallet & Keys');
    await user.type(
      screen.getByLabelText(/Description/i),
      'Found near Metro North ticket gate with two brass keys.'
    );
    await user.type(screen.getByLabelText(/Date Found/i), '2026-12-06');
    await user.type(screen.getByLabelText(/Location Found/i), 'Metro North Gate');
    await user.click(screen.getByRole('button', { name: /Review Submission/i }));

    expect(screen.getByText(/Review Found Item Report/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Submit Found Report/i }));

    await waitFor(() => {
      expect(createFoundSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          itemName: 'Silver Keychain',
          category: 'Wallet & Keys',
          imageFile: null
        })
      );
    });
    expect(await screen.findByText(/Found Item Report Saved/i)).toBeInTheDocument();
  });
});
