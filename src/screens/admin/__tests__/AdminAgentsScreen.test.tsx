/** S8: admin reviews agent applications and suspends or reinstates agents (ADR-0004). */
import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AdminAgentsScreen from '../AdminAgentsScreen';
import AgentPickerModal from '@/components/admin/AgentPickerModal';
import { AdminService } from '@/api/services/admin.service';

jest.mock('@/api/services/admin.service', () => ({
  AdminService: {
    listAgentApplications: jest.fn(),
    approveAgentApplication: jest.fn(),
    rejectAgentApplication: jest.fn(),
    listAgents: jest.fn(),
    suspendAgent: jest.fn(),
    reinstateAgent: jest.fn(),
  },
}));

const page = (content: unknown[]) => ({ data: { data: { content } } });
const pending = {
  id: 61,
  status: 'PENDING',
  applicantName: 'Ava Agent',
  applicantEmail: 'ava@example.com',
  licenseNumber: 'TX-778899',
  licenseState: 'TX',
  brokerageName: 'Lone Star Realty',
  yearsExperience: 7,
  createdAt: '2026-11-10T10:00:00',
};
const agents = [
  { id: 18, name: 'Arun Kapoor', email: 'arun@example.com', status: 'ACTIVE' },
  {
    id: 19,
    name: 'Sam Suspended',
    email: 'sam@example.com',
    status: 'SUSPENDED',
    suspensionReason: 'License lapsed',
    suspendedAt: '2026-11-01T00:00:00',
  },
];

const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));
const wrap = (ui: React.ReactElement) => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  clients.push(client);
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};
const pressAlertButton = (label: string) => {
  const buttons = (Alert.alert as jest.Mock).mock.calls.at(-1)[2];
  return buttons.find((b: { text: string }) => b.text === label).onPress();
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  (AdminService.listAgentApplications as jest.Mock).mockResolvedValue(page([pending]));
  (AdminService.listAgents as jest.Mock).mockResolvedValue(page(agents));
});

describe('AdminAgentsScreen', () => {
  it('lists pending applications with license details and the registry disclaimer', async () => {
    const screen = wrap(<AdminAgentsScreen navigation={{}} />);
    expect(await screen.findByText('Ava Agent')).toBeTruthy();
    expect(screen.getByText('License TX-778899 (TX)')).toBeTruthy();
    expect(screen.getByText('Applications (1)')).toBeTruthy();
    expect(screen.getAllByText(/not checked with state registries/).length).toBe(1);
    expect(AdminService.listAgentApplications).toHaveBeenCalledWith('PENDING', 0);
  });

  it('counts every pending application and loads the next page at the end of the list', async () => {
    const second = { ...pending, id: 62, applicantName: 'Oldest Waiting' };
    (AdminService.listAgentApplications as jest.Mock).mockImplementation(
      async (_status: string, p: number) =>
        p === 0
          ? {
              data: { data: { content: [pending], totalElements: 51, pageNumber: 0, last: false } },
            }
          : { data: { data: { content: [second], totalElements: 51, pageNumber: 1, last: true } } },
    );
    const screen = wrap(<AdminAgentsScreen navigation={{}} />);
    expect(await screen.findByText('Ava Agent')).toBeTruthy();
    expect(screen.getByText('Applications (51)')).toBeTruthy();
    expect(screen.queryByText('Oldest Waiting')).toBeNull();
    await act(async () => {
      fireEvent(screen.getByTestId('application-61').parent!.parent!, 'onEndReached');
    });
    expect(await screen.findByText('Oldest Waiting')).toBeTruthy();
    expect(AdminService.listAgentApplications).toHaveBeenLastCalledWith('PENDING', 1);
  });

  it('approve asks first, then approves and refreshes', async () => {
    (AdminService.approveAgentApplication as jest.Mock).mockResolvedValue({ data: {} });
    const screen = wrap(<AdminAgentsScreen navigation={{}} />);
    fireEvent.press(await screen.findByLabelText('Approve Ava Agent'));
    expect(AdminService.approveAgentApplication).not.toHaveBeenCalled();
    await act(async () => {
      await pressAlertButton('Approve');
    });
    expect(AdminService.approveAgentApplication).toHaveBeenCalledWith(61);
    await waitFor(() => expect(AdminService.listAgentApplications).toHaveBeenCalledTimes(2));
  });

  it('reject needs a reason, then sends it', async () => {
    (AdminService.rejectAgentApplication as jest.Mock).mockResolvedValue({ data: {} });
    const screen = wrap(<AdminAgentsScreen navigation={{}} />);
    fireEvent.press(await screen.findByLabelText('Reject Ava Agent'));
    fireEvent.press(screen.getAllByText('Reject').at(-1)!); // the dialog's button
    expect(screen.getByText('Give a reason. The person will see it.')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Reason'), ' License number not found ');
    await act(async () => {
      fireEvent.press(screen.getAllByText('Reject').at(-1)!);
    });
    expect(AdminService.rejectAgentApplication).toHaveBeenCalledWith(
      61,
      'License number not found',
    );
  });

  it('agents tab: suspend needs a reason; a suspended agent can be reinstated', async () => {
    (AdminService.suspendAgent as jest.Mock).mockResolvedValue({ data: {} });
    (AdminService.reinstateAgent as jest.Mock).mockResolvedValue({ data: {} });
    const screen = wrap(<AdminAgentsScreen navigation={{}} />);
    fireEvent.press(await screen.findByText('All agents'));
    expect(await screen.findByText('Arun Kapoor')).toBeTruthy();
    expect(screen.getByText(/License lapsed/)).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Suspend Arun Kapoor'));
    fireEvent.changeText(screen.getByLabelText('Reason'), 'Complaints under review');
    await act(async () => {
      fireEvent.press(screen.getAllByText('Suspend').at(-1)!);
    });
    expect(AdminService.suspendAgent).toHaveBeenCalledWith(18, 'Complaints under review');

    fireEvent.press(screen.getByLabelText('Reinstate Sam Suspended'));
    await act(async () => {
      await pressAlertButton('Reinstate');
    });
    expect(AdminService.reinstateAgent).toHaveBeenCalledWith(19);
  });

  it('a refused decision is shown, not swallowed', async () => {
    (AdminService.approveAgentApplication as jest.Mock).mockRejectedValue({
      response: { data: { message: 'This application is no longer pending' } },
    });
    const screen = wrap(<AdminAgentsScreen navigation={{}} />);
    fireEvent.press(await screen.findByLabelText('Approve Ava Agent'));
    await act(async () => {
      await pressAlertButton('Approve');
    });
    await waitFor(() =>
      expect(Alert.alert).toHaveBeenLastCalledWith(
        'Not done',
        'This application is no longer pending',
      ),
    );
  });
});

describe('AgentPickerModal (reassign a listing)', () => {
  it('lists active agents except the current one, and returns the pick', async () => {
    const onPick = jest.fn();
    const screen = wrap(
      <AgentPickerModal
        visible
        excludeId={18}
        title="Move to"
        onPick={onPick}
        onCancel={jest.fn()}
      />,
    );
    expect(await screen.findByText('Sam Suspended')).toBeTruthy();
    expect(screen.queryByText('Arun Kapoor')).toBeNull();
    expect(AdminService.listAgents).toHaveBeenCalledWith('ACTIVE');
    fireEvent.press(screen.getByLabelText('Move to Sam Suspended'));
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ id: 19 }));
  });
});
