<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('email')->nullable()->unique()->after('username');
        });

        DB::table('users')->orderBy('id')->get(['id', 'username'])->each(function (object $user): void {
            $alumniEmail = DB::table('alumni')
                ->where('user_id', $user->id)
                ->value('email_kontak');

            foreach ([$user->username, $alumniEmail] as $email) {
                if (! is_string($email) || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
                    continue;
                }

                $alreadyUsed = DB::table('users')
                    ->where('email', $email)
                    ->exists();

                if (! $alreadyUsed) {
                    DB::table('users')->where('id', $user->id)->update(['email' => $email]);
                    break;
                }
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['email']);
            $table->dropColumn('email');
        });
    }
};
