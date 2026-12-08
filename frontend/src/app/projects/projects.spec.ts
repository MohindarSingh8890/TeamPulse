import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../services/auth';
import { ProjectService } from '../services/project';
import { Project } from '../models/models';
import { ProjectsComponent } from './projects';

describe('ProjectsComponent', () => {
  let fixture: ComponentFixture<ProjectsComponent>;

  it('opens the project detail dialog with the full description for employees', async () => {
    const description = 'Detailed project requirements. '.repeat(400);
    const project: Project = {
      id: 1,
      name: 'Large project',
      description,
      owner_id: 1,
      created_at: '',
    };

    await TestBed.configureTestingModule({
      imports: [ProjectsComponent],
      providers: [
        {
          provide: ProjectService,
          useValue: {
            getMyProjects: () => of([project]),
            getProjectMembers: () => of([]),
          },
        },
        {
          provide: AuthService,
          useValue: {
            isOwner: () => false,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectsComponent);
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    Object.defineProperty(dialog, 'showModal', {
      value: () => dialog.setAttribute('open', ''),
    });

    (fixture.nativeElement.querySelector('.project-card-open') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.querySelector('.project-full-description')?.textContent).toBe(description);
  });
});
