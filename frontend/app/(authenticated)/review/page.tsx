import { ComplaintList } from '../complaints/ComplaintList';
import { WorkspacePage } from '../Shell';

export default function Page() {
    return (
        <WorkspacePage>
            <ComplaintList review />
        </WorkspacePage>
    );
}
