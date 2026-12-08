package no.nav.data.common.security;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import no.nav.data.common.security.azure.AADStatelessAuthenticationFilter;
import no.nav.data.common.security.dto.AppRole;
import no.nav.data.common.web.UserFilter;

@Configuration
@EnableMethodSecurity(jsr250Enabled = true)
public class WebSecurityConfig {

    private final UserFilter userFilter = new UserFilter();

    private AADStatelessAuthenticationFilter aadAuthFilter;
    private SecurityProperties securityProperties;

    @Autowired
    public WebSecurityConfig(AADStatelessAuthenticationFilter aadAuthFilter, SecurityProperties securityProperties) {
        this.aadAuthFilter = aadAuthFilter;
        this.securityProperties = securityProperties;
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        // Stateless API using bearer tokens (no cookies/sessions), so CSRF does not apply
        http.csrf(AbstractHttpConfigurer::disable) // codeql[java/spring-disabled-csrf-protection]
                .logout(AbstractHttpConfigurer::disable)
                .sessionManagement(httpSecuritySessionManagementConfigurer -> httpSecuritySessionManagementConfigurer.sessionCreationPolicy(SessionCreationPolicy.STATELESS));

        addFilters(http);

        if (securityProperties == null || !securityProperties.isEnabled()) {
            http.authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
            return http.build();
        }

        allowAll(http,
                "/error",
                "/login",
                "/oauth2/callback",
                "/userinfo",
                "/internal/**",
                "/swagger*/**",
                "/v3/api-docs",
                "/v3/api-docs/**",
                "/behandling/shortbyid",

                // Graphql
                "/playground*/**",
                "/voyager*/**",
                "/vendor/voyager/**",
                "/vendor/playground/**",
                "/graphql*/**"
        );

        allowGetAndOptions(http,
                "/codelist/**",
                "/informationtype/**",
                "/policy/**",
                "/behandling/**",
                "/databehandler/**",
                "/dpprocess/**",
                "/term/**",
                "/aaregavtale/**",
                "/team/**",
                "/utlevering/**",
                "/document/**",
                "/settings/**",
                "/event/**",
                "/alert/**",
                "/export/**",
                "/dash/**",
                "/nom/**"
        );

        adminOnly(http,
                "/codelist/**",
                "/audit/**",
                "/settings/**"
        );

        adminOrSuperOnly(http,
                "/behandling/revision/**"
        );

        http.authorizeHttpRequests(auth -> auth.requestMatchers("/logout").authenticated());
        // TODO (Claude): SIKKERHET - denne catch-all-regelen (commit 6887ee281, "fix swagger / Spring Security 7") gjør at
        //  anyRequest().hasRole(WRITE) under aldri nås. Alle POST/PUT/DELETE uten egen regel over er dermed åpne uten
        //  innlogging/skriverolle (ingen @RolesAllowed/@PreAuthorize i koden). Fjern linjen, og legg eksplisitte unntak
        //  for det som må være åpent (f.eks. GET /app, GET /etterlevelse, POST /frontendlog, swagger) i allowAll/allowGetAndOptions.
        http.authorizeHttpRequests(auth -> auth.requestMatchers("/**").permitAll());
        http.authorizeHttpRequests(auth -> auth.anyRequest().hasRole(AppRole.WRITE.name()));
        return http.build();
    }

    private void adminOnly(HttpSecurity http, String... paths) throws Exception {
        for (String path : paths) {
            http.authorizeHttpRequests(auth -> auth.requestMatchers(path).hasRole(AppRole.ADMIN.name()));
        }
    }

    private void adminOrSuperOnly(HttpSecurity http, String... paths) throws Exception {
        for (String path : paths) {
            http.authorizeHttpRequests(auth -> auth.requestMatchers(path).hasAnyRole(AppRole.ADMIN.name(), AppRole.SUPER.name()));
        }
    }

    private void allowAll(HttpSecurity http, String... paths) throws Exception {
        for (String path : paths) {
            http.authorizeHttpRequests(auth -> auth.requestMatchers(path).permitAll());
        }
    }

    private void allowGetAndOptions(HttpSecurity http, String... paths) throws Exception {
        for (String path : paths) {
            http.authorizeHttpRequests(auth -> auth.requestMatchers(HttpMethod.GET, path).permitAll());
            http.authorizeHttpRequests(auth -> auth.requestMatchers(HttpMethod.OPTIONS, path).permitAll());
        }
    }

    private void addFilters(HttpSecurity http) {
        // In lightweight mvc tests where authfilter is not initialized
        if (aadAuthFilter != null) {
            http.addFilterBefore(aadAuthFilter, UsernamePasswordAuthenticationFilter.class);
        }
        http.addFilterAfter(userFilter, UsernamePasswordAuthenticationFilter.class);
    }

}
