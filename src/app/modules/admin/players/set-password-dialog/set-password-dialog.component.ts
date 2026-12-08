import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { UntypedFormControl, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { FacadeService } from 'app/shared/services/facade.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { LogsService } from 'app/shared/services/logs.service';
import { Subject } from 'rxjs';

export interface UserPasswordData {
    id: string;
    Name: string;
    Email: string;
    passwordControl: UntypedFormControl;
    status?: 'success' | 'error' | 'pending' | '';
    message?: string;
}

@Component({
    standalone: false,
    selector: 'app-set-password-dialog',
    templateUrl: './set-password-dialog.component.html',
    styleUrls: ['./set-password-dialog.component.scss'],
})
export class SetPasswordDialogComponent implements OnInit, OnDestroy {
    passwordForm: FormGroup;
    usersWithPasswords: UserPasswordData[] = [];
    isLoading = false;
    showPasswordField: string = 'password';

    private _unsubscribeAll: Subject<any> = new Subject<any>();

    constructor(
        public dialogRef: MatDialogRef<SetPasswordDialogComponent>,
        @Inject(MAT_DIALOG_DATA) public data: any[],
        private _formBuilder: FormBuilder,
        private _facadeService: FacadeService,
        private _snackBar: MatSnackBar,
        private _logsService: LogsService
    ) {
        this.passwordForm = this._formBuilder.group({});
        this.data.forEach(user => {
            const passwordControl = new UntypedFormControl('', [Validators.required, Validators.minLength(6)]);
            this.passwordForm.addControl(user.id, passwordControl);
            this.usersWithPasswords.push({
                id: user.id,
                Name: user.Name,
                Email: user.Email,
                passwordControl: passwordControl,
                status: 'pending',
            });
        });
    }

    ngOnInit(): void {
        this._logsService.log('SetPasswordDialogComponent initialized', 'INFO');
    }

    async savePasswords(): Promise<void> {
        this._logsService.log('Admin Click on Save Passwords in Set Password Dialog', 'INFO', { usersCount: this.usersWithPasswords.length });
        if (this.passwordForm.invalid) {
            this._logsService.log('Set Password Dialog form is invalid', 'WARN');
            this._snackBar.open('Please fill in all passwords with at least 6 characters.', 'Close', { duration: 3000 });
            return;
        }

        this.isLoading = true;

        for (const user of this.usersWithPasswords) {
            if (!user.Email) {
                user.status = 'error';
                user.message = 'No email on file for this player.';
                continue;
            }
            if (!user.passwordControl.valid) {
                user.status = 'error';
                user.message = 'Invalid password.';
                continue;
            }

            try {
                // Existing accounts can only have their password changed through the
                // Firebase Admin SDK (firebaseAdminSDK Hasura action, type "update").
                // No email is sent — this only changes the password.
                await this._facadeService.updateFirebaseUserPassword(user.Email, user.passwordControl.value);
                user.status = 'success';
                user.message = 'Password updated.';
                this._logsService.log('Player Password updated in Set Password Dialog', 'INFO', { playerId: user.id });
            } catch (error) {
                user.status = 'error';
                user.message = this.getErrorMessage(error);
                this._logsService.log('Updating Player Password Failed in Set Password Dialog', 'ERROR', { playerId: user.id, error: user.message });
            }
        }

        this.isLoading = false;

        const failedCount = this.usersWithPasswords.filter(u => u.status === 'error').length;
        const updatedCount = this.usersWithPasswords.filter(u => u.status === 'success').length;
        this._snackBar.open(
            failedCount
                ? `${updatedCount} updated, ${failedCount} failed.`
                : `Password updated for ${updatedCount} player${updatedCount === 1 ? '' : 's'}.`,
            'Close',
            { duration: 3000 }
        );
        this._logsService.log('Set Passwords processing completed in Set Password Dialog', 'INFO', { usersCount: this.usersWithPasswords.length, updatedCount, failedCount });
    }

    private getErrorMessage(error: any): string {
        const serverMessage = error?.graphQLErrors?.[0]?.message || error?.message;
        return serverMessage ? `Failed: ${serverMessage}` : 'Failed to update password. Please try again.';
    }

    onClose(): void {
        this._logsService.log('Admin Click on Close in Set Password Dialog', 'INFO');
        this.dialogRef.close();
    }

    ngOnDestroy(): void {
        this._logsService.log('SetPasswordDialogComponent destroyed', 'INFO');
        this._unsubscribeAll.next(null);
        this._unsubscribeAll.complete();
    }
}
