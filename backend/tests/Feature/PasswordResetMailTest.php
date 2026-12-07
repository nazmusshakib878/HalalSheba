<?php
namespace Tests\Feature;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/**
 * Admin password reset must be delivered through the same settings-based
 * Gmail SMTP path as the order alerts (NotificationService::applySettingsMailer),
 * because the server .env has no MAIL_* settings and the default mailer
 * would silently drop the reset email.
 */
class PasswordResetMailTest extends TestCase {
    use RefreshDatabase;

    private function seedSmtpSettings(): void {
        DB::table('settings')->insert(['key' => 'notifications', 'value' => json_encode([
            'admin_email' => 'halalsheba25@gmail.com',
            'email_enabled' => true,
            'smtp_host' => 'smtp.gmail.com',
            'smtp_port' => 587,
            'smtp_encryption' => 'tls',
            'smtp_user' => 'halalsheba25@gmail.com',
            'smtp_pass' => 'test-app-password',
        ])]);
    }

    public function test_forgot_password_sends_reset_link_via_settings_smtp(): void {
        $this->seedSmtpSettings();
        $user = User::factory()->create(['email' => 'admin-reset@example.com']);
        Notification::fake();

        $this->postJson('/api/forgot-password', ['email' => $user->email])
            ->assertOk()
            ->assertJson(['message' => 'If this account exists, a reset link has been sent.']);

        Notification::assertSentTo($user, ResetPassword::class);
        $this->assertTrue(
            DB::table('password_reset_tokens')->where('email', $user->email)->exists(),
            'A password reset token row should have been created.'
        );

        // The settings mailer must have been applied for the send.
        $this->assertSame('smtp', config('mail.default'));
        $this->assertSame('smtp.gmail.com', config('mail.mailers.smtp.host'));
        $this->assertSame(587, config('mail.mailers.smtp.port'));
        $this->assertSame('tls', config('mail.mailers.smtp.encryption'));
        $this->assertSame('halalsheba25@gmail.com', config('mail.mailers.smtp.username'));
        $this->assertSame('halalsheba25@gmail.com', config('mail.from.address'));
        $this->assertSame('Halal Sheba', config('mail.from.name'));
    }

    public function test_forgot_password_without_smtp_settings_still_works(): void {
        $user = User::factory()->create(['email' => 'admin-plain@example.com']);
        Notification::fake();

        $this->postJson('/api/forgot-password', ['email' => $user->email])
            ->assertOk()
            ->assertJson(['message' => 'If this account exists, a reset link has been sent.']);

        Notification::assertSentTo($user, ResetPassword::class);
        $this->assertTrue(
            DB::table('password_reset_tokens')->where('email', $user->email)->exists(),
            'A password reset token row should have been created.'
        );

        // Fallback path unchanged: with no SMTP password configured the
        // settings mailer is not applied and the default mailer remains.
        $this->assertSame('array', config('mail.default'));
    }
}
