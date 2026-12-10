import { Component, OnInit, ViewChild, ElementRef } from "@angular/core";
import { Router, ActivatedRoute } from "@angular/router";
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ViewEncapsulation } from "@angular/core";
import { Apollo } from "apollo-angular";
import { Player, ClubMembership, UserSessionModel } from "app/shared/models/player.model";
import { FacadeService } from "app/shared/services/facade.service";
import {
  UniqueIdGenerator,
  generateGemId,
  Constants,
  General,
} from "app/shared/classes/general";
import { firstValueFrom, of } from "rxjs";
import { read, utils } from "xlsx";
import { LogsService } from "app/shared/services/logs.service";
import { Course } from "app/shared/models/course.model";
import { LocalStorageService } from "app/shared/services/localStorage";
import { FuseConfirmationService } from "@fuse/services/confirmation";

@Component({
    standalone: false,
  selector: 'app-course',
  templateUrl: './course.component.html',
  styleUrls: ['./course.component.scss']
})
export class CourseComponent implements OnInit {

  dataSource: MatTableDataSource<Course>
  @ViewChild(MatPaginator) paginator: MatPaginator;
  @ViewChild(MatSort) sort: MatSort;
  Courses: Course[] = [];
  displayedColumns = [
    "name",
    "noOfHoles",
    "par",
    "country",
    "city",
    "status",
    "action",
  ];
  courseData: any;
  public loggedInuser: UserSessionModel;
  /** Id of the course currently being checked / deleted (blocks double clicks). */
  deletingId: string | null = null;

  /** Status picked with the count buttons; null = all courses. */
  statusFilter: string | null = null;
  private searchTerm = '';

  /** Number of loaded courses with the given status (ignores the search box). */
  countByStatus(status: string): number {
    return this.Courses?.filter((c) => c.status === status).length ?? 0;
  }
  constructor(
    private location: Router,
    private route: ActivatedRoute,
    private apollo: Apollo,
    public snackBar: MatSnackBar,
    public dialog: MatDialog,
    private facadeService: FacadeService,
    private logger: LogsService,
    public _localStorage: LocalStorageService,
    private _fuseConfirmationService: FuseConfirmationService,

  ) { }

  async ngOnInit() {
    this.logger.log('Admin comes to Courses Page', "info");

    this.loggedInuser = this._localStorage.get(Constants.LOGGED_IN_USER);
    let dataCourses: any;
    this.logger.log('Getting Courses Data', "info");
    if (this._localStorage.isSuperAdmin()) {
      dataCourses = await this.facadeService.getCoursesList();
    } else {
      dataCourses = await this.facadeService.getCoursesListbyID(this.loggedInuser.id);
    }
    this.Courses = dataCourses?.course;
    this.logger.log('Getting Courses Data Successful', "info", this.Courses?.length);
    //console.log(this.Courses)
    this.dataSource = new MatTableDataSource(this.Courses);
    const matchesText = this.dataSource.filterPredicate;
    this.dataSource.filterPredicate = (course) =>
      (!this.statusFilter || course.status === this.statusFilter) &&
      (!this.searchTerm || matchesText(course, this.searchTerm));
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
    this.applyFilters();
  }


  redirectToUpdate = (id: string) => {
    this.logger.log('Admin Click on Edit in Courses Page', "info", id);
    this.location.navigate(["/course/update/" + id]);
  };

  applyFilter(filterValue: string) {
    this.searchTerm = filterValue.trim().toLowerCase();
    this.applyFilters();
  }

  /** Count button clicked: show that status only; clicking it again shows all. */
  filterByStatus(status: string | null): void {
    this.statusFilter = this.statusFilter === status ? null : status;
    this.logger.log('Admin filters Courses by status', "info", this.statusFilter ?? 'All');
    this.applyFilters();
  }

  private applyFilters(): void {
    if (!this.dataSource) { return; } // still loading
    // An empty string switches filtering off; any other value re-runs the predicate.
    this.dataSource.filter = this.statusFilter || this.searchTerm ? `${this.statusFilter ?? ''}|${this.searchTerm}` : '';
    this.dataSource.paginator?.firstPage();
  }

  createCourse() {
    this.logger.log('Admin Click on Create Course in Courses Page', "info");
    this.location.navigate(['/courses2/add']);
  }

  /** Super admin only: delete a course and its setup data, unless it has been played/booked. */
  async deleteCourse(course: Course): Promise<void> {
    if (!this._localStorage.isSuperAdmin() || this.deletingId) { return; }
    this.logger.log('Admin Click on Delete Course in Courses Page', "info", { id: course.id, name: course.name });
    this.deletingId = course.id;

    try {
      const { usedBy } = await this.facadeService.getCourseDeleteInfo(course.id);
      if (usedBy.length) {
        this.logger.log('Course delete blocked: course is in use', "warn", { id: course.id, usedBy });
        this._fuseConfirmationService.open({
          title: `"${course.name}" can't be deleted`,
          message: `It is used by ${usedBy.join(', ')}. Deleting it would remove that history.`,
          actions: { confirm: { label: 'OK', color: 'primary' }, cancel: { show: false } },
        });
        return;
      }

      const confirmation = this._fuseConfirmationService.open({
        title: 'Delete course',
        message: `Permanently delete "${course.name}" with all its holes, hazards, tees, hole sets and ratings? This cannot be undone.`,
        actions: { confirm: { label: 'Delete', color: 'warn' }, cancel: { label: 'Cancel' } },
      });
      if (await firstValueFrom(confirmation.afterClosed()) !== 'confirmed') { return; }

      await this.facadeService.deleteCourse(course.id);
      this.logger.log('Course deleted successfully', "info", { id: course.id, name: course.name });

      this.Courses = this.dataSource.data.filter((c) => c.id !== course.id);
      this.dataSource.data = this.Courses;
      this.snackBar.open('Course deleted.', 'x', { duration: 4000 });
    } catch (error) {
      this.logger.log('Deleting Course Failed', "error", { id: course.id, error: error?.message });
      this.snackBar.open(`Course not deleted: ${error?.message ?? 'please try again.'}`, 'x', { duration: 8000 });
    } finally {
      this.deletingId = null;
    }
  }

  compelteCourse(id) {
    this.logger.log('Admin Click on Activate Course in Courses Page', "info", id);
    console.log(id);
    const confirmation = this._fuseConfirmationService.open({
      title: 'Course Status',
      message: 'Are you sure you want to activate this course?',
      actions: {
        confirm: {
          label: 'Confirm',
        },
      },
    });

    // Subscribe to the confirmation dialog closed action
    confirmation.afterClosed().subscribe(async (result) => {
      this.logger.log(result === 'confirmed' ? 'Admin confirmed Activate Course' : 'Admin cancelled Activate Course', "info", id);
      // If the confirm button pressed...
      if (result === 'confirmed') {
        try {
          const success = await this.facadeService.updateCourseStatus(id);
          console.log(success);

          if (success) {
            this.logger.log('Course status updated successfully', "info", id);
            // Update the dataSource data
            this.dataSource.data = this.dataSource.data.map(course => {
              if (course.id === id) {
                return { ...course, status: 'Active' };
              } else {
                return course;
              }
            });
            this.Courses = this.dataSource.data;
            this.dataSource._updateChangeSubscription();
            // Optional: Refresh paginator if necessary
            //this.dataSource.paginator?.firstPage();
          }
        } catch (error) {
          this.logger.log('Updating Course status Failed', "error", error);
          console.error('Error updating course status:', error);
        }
      }
    })


  }
}
